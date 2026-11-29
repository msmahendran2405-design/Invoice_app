/**
 * Authentication Service
 * Handles user login, registration, and session management.
 * Passwords are hashed using a simple hash for localStorage mode.
 */

import db, { SHEET_NAMES } from './googleSheets';
import apiClient from './apiClient';

const AUTH_SESSION_KEY = 'invoice_app_session';

class AuthService {
  constructor() {
    this.currentUser = null;
    this.loadSession();
  }

  // Simple hash function for password (bcryptjs would be used in production)
  simpleHash(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32bit integer
    }
    return 'hash_' + Math.abs(hash).toString(36);
  }

  loadSession() {
    try {
      const session = localStorage.getItem(AUTH_SESSION_KEY);
      if (session) {
        this.currentUser = JSON.parse(session);
      }
    } catch (e) {
      this.currentUser = null;
    }
  }

  saveSession(user) {
    const sessionUser = { ...user };
    delete sessionUser.password_hash;
    this.currentUser = sessionUser;
    localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(sessionUser));
  }

  clearSession() {
    this.currentUser = null;
    localStorage.removeItem(AUTH_SESSION_KEY);
  }

  getCurrentUser() {
    return this.currentUser;
  }

  isLoggedIn() {
    return this.currentUser !== null;
  }

  isAdmin() {
    return this.currentUser?.role === 'admin' || this.currentUser?.username === 'admin@invoice.com';
  }

  isClient() {
    return this.currentUser?.role === 'client';
  }

  async login(username, password) {
    try {
      const res = await apiClient.post('/auth/login', { username, password });
      if (res && res.token) {
        apiClient.setToken(res.token);
      }
      if (res && res.user) {
        this.saveSession(res.user);
        return res.user;
      }
    } catch (apiErr) {
      console.warn('API login failed, checking fallback:', apiErr.message);
      // If server unreachable or error, try local check as graceful offline fallback
      try {
        const users = await db.fetchSheet(SHEET_NAMES.USERS);
        const cleanUsername = (username || '').trim().toLowerCase();
        const user = users.find(u => 
          (u.username?.toLowerCase() === cleanUsername || u.email?.toLowerCase() === cleanUsername) && 
          u.is_active !== 'false'
        );
        if (user) {
          const defaultPasswords = {
            'admin@invoice.com': 'admin@123',
            admin: 'admin@123',
            client1: 'client123',
          };
          if (
            (defaultPasswords[user.username] && password === defaultPasswords[user.username]) ||
            (defaultPasswords[cleanUsername] && password === defaultPasswords[cleanUsername]) ||
            user.password === password
          ) {
            this.saveSession(user);
            return user;
          }
        }
      } catch (fbErr) {
        // Fall through
      }
      throw new Error(apiErr.message || 'Invalid username or password');
    }
    throw new Error('Invalid username or password');
  }

  logout() {
    apiClient.clearToken();
    this.clearSession();
  }

  async register(userData) {
    const users = await db.fetchSheet(SHEET_NAMES.USERS);
    
    // Check if username exists
    if (users.find(u => u.username === userData.username)) {
      throw new Error('Username already exists');
    }

    // Check if email exists
    if (userData.email && users.find(u => u.email === userData.email)) {
      throw new Error('Email already exists');
    }

    const now = new Date().toISOString();
    const avatarColors = ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4', '#f97316'];

    // Assign a unique company_id for every new shop owner so their data never mingles
    const maxCompanyId = users.reduce((max, u) => Math.max(max, parseInt(u.company_id) || 1), 1);
    const assignedCompanyId = userData.company_id ? String(userData.company_id) : String(maxCompanyId + 1);
    const cleanSheetUrl = (userData.google_sheet_url || '').trim();
    
    const newUser = {
      company_id: assignedCompanyId,
      username: userData.username,
      password: userData.password,
      password_hash: this.simpleHash(userData.password),
      role: userData.role || 'client',
      full_name: userData.full_name || userData.username,
      email: userData.email || '',
      phone: userData.phone || '',
      company_name: userData.company_name || 'My Mobile Service Center',
      gstin: userData.gstin || '',
      address: userData.address || '',
      city: userData.city || '',
      state: userData.state || 'Tamil Nadu',
      upi_id: userData.upi_id || '',
      invoice_prefix: userData.invoice_prefix || 'MOB-',
      google_sheet_url: cleanSheetUrl,
      subscription_valid_until: userData.subscription_valid_until || new Date(Date.now() + 365 * 86400000).toISOString().split('T')[0],
      avatar_color: avatarColors[Math.floor(Math.random() * avatarColors.length)],
      is_active: 'true',
      created_at: now,
      updated_at: now,
    };

    const createdUser = await db.appendRow(SHEET_NAMES.USERS, newUser);

    // Create isolated Company entry for this shop
    try {
      await db.appendRow(SHEET_NAMES.COMPANIES, {
        id: assignedCompanyId,
        name: newUser.company_name,
        gstin: newUser.gstin,
        address: newUser.address,
        city: newUser.city,
        state: newUser.state,
        email: newUser.email,
        phone: newUser.phone,
        invoice_prefix: newUser.invoice_prefix,
        upi_id: newUser.upi_id,
        google_sheet_url: cleanSheetUrl,
        is_active: 'true',
        created_at: now,
        updated_at: now,
      });

      if (cleanSheetUrl) {
        await db.appendRow(SHEET_NAMES.SETTINGS, {
          company_id: assignedCompanyId,
          key: `client_sheet_url_${assignedCompanyId}`,
          value: cleanSheetUrl,
          category: 'database',
          updated_at: now,
        });
      }
    } catch (e) {
      console.warn('Company/Sheet metadata sync note:', e);
    }

    return createdUser;
  }

  async updateUser(id, userData) {
    const updateData = { ...userData, updated_at: new Date().toISOString() };
    
    if (userData.password) {
      updateData.password = userData.password;
      updateData.password_hash = this.simpleHash(userData.password);
    }

    if (userData.google_sheet_url !== undefined) {
      updateData.google_sheet_url = (userData.google_sheet_url || '').trim();
    }

    const updated = await db.updateRow(SHEET_NAMES.USERS, id, updateData);

    // Sync client's dedicated Google Sheet URL into Settings for server-side lookup
    if (userData.google_sheet_url !== undefined) {
      try {
        const companyId = String(updated?.company_id || userData.company_id || id);
        const settings = await db.fetchSheet(SHEET_NAMES.SETTINGS, true);
        const key = `client_sheet_url_${companyId}`;
        const existing = settings.find(s => s.key === key);
        if (existing) {
          await db.updateRow(SHEET_NAMES.SETTINGS, existing.id, {
            ...existing,
            value: updateData.google_sheet_url,
            updated_at: new Date().toISOString(),
          });
        } else if (updateData.google_sheet_url) {
          await db.appendRow(SHEET_NAMES.SETTINGS, {
            company_id: companyId,
            key,
            value: updateData.google_sheet_url,
            category: 'database',
            updated_at: new Date().toISOString(),
          });
        }
      } catch (e) {
        console.warn('Could not sync client_sheet_url setting:', e);
      }
    }

    return updated;
  }

  async changePassword(userId, oldPassword, newPassword) {
    const users = await db.fetchSheet(SHEET_NAMES.USERS);
    const user = users.find(u => String(u.id) === String(userId));
    
    if (!user) throw new Error('User not found');

    // Verify old password
    if (user.password_hash !== '$2a$10$defaulthash') {
      const oldHash = this.simpleHash(oldPassword);
      if (user.password_hash !== oldHash) {
        throw new Error('Current password is incorrect');
      }
    }

    const newHash = this.simpleHash(newPassword);
    await db.updateRow(SHEET_NAMES.USERS, userId, {
      ...user,
      password_hash: newHash,
      updated_at: new Date().toISOString(),
    });

    return true;
  }

  async getAllUsers() {
    return await db.fetchSheet(SHEET_NAMES.USERS);
  }

  async deleteUser(id) {
    return await db.deleteRow(SHEET_NAMES.USERS, id);
  }

  logout() {
    this.clearSession();
  }
}

const authService = new AuthService();
export default authService;
