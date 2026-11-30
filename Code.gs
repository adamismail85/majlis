/**
 * ============================================================================
 * SISTEM MAJLIS ANUGERAH KECEMERLANGAN 2026 - GOOGLE APPS SCRIPT BACKEND
 * ============================================================================
 * Production-ready Google Sheets Database API with:
 * - ScriptProperties for Spreadsheet ID & Admin Credentials (Zero hardcoded secrets)
 * - LockService for safe concurrent write operations
 * - CacheService for fast public read queries
 * - Server-side Token Authentication for Admin operations
 * - Consistent JSON Response Structure { success, message, data }
 */

const CACHE_TTL_SECONDS = 300; // 5 minutes cache for public settings & awards
const TOKEN_TTL_SECONDS = 7200; // 2 hours admin session token

// ----------------------------------------------------------------------------
// 1. DATABASE INITIALIZATION & SETUP
// ----------------------------------------------------------------------------
/**
 * Run this function ONCE from the Apps Script Editor to create all 5 required
 * worksheets (SETTINGS, STUDENTS, AWARDS, RECIPIENTS, ADMIN_LOG) and configure
 * SPREADSHEET_ID. No sample records or default administrator credentials are created.
 */
function initializeDatabase() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Buka Apps Script daripada Google Spreadsheet sasaran sebelum menjalankan initializeDatabase().');

  const props = PropertiesService.getScriptProperties();
  props.setProperty('SPREADSHEET_ID', ss.getId());

  // Production initialization creates schema only. It NEVER inserts sample students,
  // awards, recipients, default passwords, or fabricated event details.
  const sheetsConfig = {
    SETTINGS: {
      headers: ['Key', 'Value'],
      rows: [
        ['EVENT_TITLE', ''],
        ['SCHOOL_NAME', ''],
        ['EVENT_YEAR', '2026'],
        ['EVENT_DATE', ''],
        ['EVENT_TIME', ''],
        ['EVENT_VENUE', ''],
        ['EVENT_OFFICIATOR', ''],
        ['EVENT_DESCRIPTION', ''],
        ['SCHOOL_LOGO', ''],
        ['BACKGROUND_MUSIC', ''],
        ['COUNTDOWN_ENABLED', 'FALSE'],
        ['MUSIC_ENABLED', 'FALSE'],
        ['SYSTEM_STATUS', 'ACTIVE']
      ]
    },
    STUDENTS: { headers: ['student_id', 'student_name', 'class', 'status'], rows: [] },
    AWARDS: { headers: ['award_id', 'award_name', 'description', 'icon', 'category', 'status'], rows: [] },
    RECIPIENTS: { headers: ['recipient_id', 'student_id', 'award_id', 'remarks'], rows: [] },
    ADMIN_LOG: { headers: ['timestamp', 'username', 'action', 'details'], rows: [] }
  };

  Object.keys(sheetsConfig).forEach(name => {
    let sheet = ss.getSheetByName(name);
    const cfg = sheetsConfig[name];
    if (!sheet) sheet = ss.insertSheet(name);

    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, cfg.headers.length)
        .setValues([cfg.headers])
        .setFontWeight('bold');
      sheet.setFrozenRows(1);
      if (cfg.rows.length) {
        sheet.getRange(2, 1, cfg.rows.length, cfg.headers.length).setValues(cfg.rows);
      }
    } else {
      // Existing sheets are preserved. Do not overwrite production records.
      const existingHeaders = sheet.getRange(1, 1, 1, cfg.headers.length).getDisplayValues()[0];
      if (cfg.headers.some((header, i) => String(existingHeaders[i] || '').trim() !== header)) {
        throw new Error('Struktur header tidak sepadan untuk sheet ' + name + '. Semak secara manual sebelum meneruskan.');
      }
    }
  });

  logActivity('INIT_DATABASE', 'Production database schema initialized; no sample records inserted.', 'system');
  Logger.log('Database schema initialized. Spreadsheet ID: ' + ss.getId());
}

/**
 * Helper to update Admin username & hashed password securely in Script Properties
 */
function setupAdminAccount(username, plainPassword) {
  username = String(username || '').trim();
  plainPassword = String(plainPassword || '');
  if (!/^[A-Za-z0-9._-]{4,40}$/.test(username)) {
    throw new Error('Nama pengguna mesti 4-40 aksara dan hanya mengandungi huruf, nombor, titik, garis atau sengkang.');
  }
  if (plainPassword.length < 14) {
    throw new Error('Kata laluan mesti sekurang-kurangnya 14 aksara.');
  }

  const props = PropertiesService.getScriptProperties();
  const salt = Utilities.getUuid() + Utilities.getUuid();
  props.setProperty('ADMIN_USER', username);
  props.setProperty('ADMIN_PASS_SALT', salt);
  props.setProperty('ADMIN_PASS_HASH', passwordHash(plainPassword, salt));
  logActivity('UPDATE_ADMIN_CRED', 'Admin credentials configured via Script Editor.', username);
  return 'Akaun pentadbir berjaya dikonfigurasikan.';
}

// ----------------------------------------------------------------------------
// 2. HTTP ROUTING (doGet & doPost)
// ----------------------------------------------------------------------------
function doGet(e) {
  try {
    const params = (e && e.parameter) ? e.parameter : {};
    const action = params.action || '';

    switch (action) {
      case 'settings':
        return jsonResponse(true, 'Settings retrieved', getSystemSettings());
      case 'searchStudents':
        return jsonResponse(true, 'Search completed', searchStudents(params.keyword || ''));
      case 'studentDetails':
        return jsonResponse(true, 'Student details retrieved', getStudentDetails(params.studentId));
      case 'studentAwards':
        return jsonResponse(true, 'Student awards retrieved', getStudentAwards(params.studentId));
      case 'awards':
        return jsonResponse(true, 'Awards retrieved', getAllAwards());
      case 'awardDetails':
        return jsonResponse(true, 'Award details retrieved', getAwardDetails(params.awardId));
      case 'awardRecipients':
        return jsonResponse(true, 'Award recipients retrieved', getAwardRecipients(params.awardId));
      // Protected Admin GET routes
      case 'statistics':
        requireAdminAuth(params.token);
        return jsonResponse(true, 'Statistics retrieved', getDashboardStatistics());
      case 'allStudents':
        requireAdminAuth(params.token);
        return jsonResponse(true, 'Students retrieved', getAllStudents());
      case 'allRecipients':
        requireAdminAuth(params.token);
        return jsonResponse(true, 'Recipients retrieved', getAllRecipientsEnriched());
      case 'adminLogs':
        requireAdminAuth(params.token);
        return jsonResponse(true, 'Logs retrieved', getAdminLogs());
      default:
        return jsonResponse(false, 'Invalid or missing action parameter.', null);
    }
  } catch (err) {
    return jsonResponse(false, err.message || 'Unable to process request', null);
  }
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents || '{}');
    const action = body.action || '';
    const data = body.data || {};

    if (action === 'adminLogin') {
      return jsonResponse(true, 'Login successful', adminLogin(data.username, data.password));
    }

    // All write operations require valid server-side Admin Token
    const adminUser = requireAdminAuth(body.token);

    switch (action) {
      case 'addStudent':
        return jsonResponse(true, 'Murid berjaya ditambah.', addStudent(data, adminUser));
      case 'updateStudent':
        return jsonResponse(true, 'Rekod murid dikemas kini.', updateStudent(data, adminUser));
      case 'deleteStudent':
        return jsonResponse(true, 'Murid berjaya dipadam.', deleteStudent(data.student_id, adminUser));
      case 'addAward':
        return jsonResponse(true, 'Anugerah berjaya ditambah.', addAward(data, adminUser));
      case 'updateAward':
        return jsonResponse(true, 'Anugerah berjaya dikemas kini.', updateAward(data, adminUser));
      case 'deleteAward':
        return jsonResponse(true, 'Anugerah berjaya dipadam.', deleteAward(data.award_id, adminUser));
      case 'assignAward':
        return jsonResponse(true, 'Anugerah berjaya diagihkan.', assignAward(data.student_id, data.award_id, data.remarks, adminUser));
      case 'removeAward':
        return jsonResponse(true, 'Rekod penerima berjaya dibuang.', removeAward(data.recipient_id, adminUser));
      case 'updateSettings':
        return jsonResponse(true, 'Tetapan majlis berjaya disimpan.', updateSettings(data, adminUser));
      default:
        return jsonResponse(false, 'Unknown POST action.', null);
    }
  } catch (err) {
    return jsonResponse(false, err.message || 'Unable to process POST request', null);
  }
}

// ----------------------------------------------------------------------------
// 3. CORE READ FUNCTIONS (WITH CACHE SERVICE)
// ----------------------------------------------------------------------------
function getSystemSettings() {
  const cache = CacheService.getScriptCache();
  const cached = cache.get('SETTINGS_JSON');
  if (cached) return JSON.parse(cached);

  const sheet = getSheet('SETTINGS');
  const rows = sheet.getDataRange().getValues();
  const settings = {};
  for (let i = 1; i < rows.length; i++) {
    if (rows[i][0]) settings[String(rows[i][0]).trim()] = String(rows[i][1] || '');
  }
  cache.put('SETTINGS_JSON', JSON.stringify(settings), CACHE_TTL_SECONDS);
  return settings;
}

function getAllStudents() {
  const rows = getSheet('STUDENTS').getDataRange().getValues();
  return rowsToObjects(rows);
}

function searchStudents(keyword) {
  const normKey = normalizeName(keyword);
  if (!normKey || normKey.length < 2) return [];

  const students = getAllStudents();
  const recipients = rowsToObjects(getSheet('RECIPIENTS').getDataRange().getValues());
  const seen = {};
  const results = [];

  for (let i = 0; i < students.length; i++) {
    const s = students[i];
    if (String(s.status).toUpperCase() !== 'ACTIVE') continue;
    const hay = normalizeName(s.student_name + ' ' + s.class);
    if (hay.indexOf(normKey) !== -1 && !seen[s.student_id]) {
      seen[s.student_id] = true;
      const count = recipients.filter(r => r.student_id === s.student_id).length;
      results.push({
        student_id: s.student_id,
        student_name: s.student_name,
        class: s.class,
        award_count: count
      });
      if (results.length >= 15) break;
    }
  }
  return results;
}

function getStudentDetails(studentId) {
  if (!studentId) throw new Error('studentId diperlukan.');
  const students = getAllStudents();
  const st = students.find(s => s.student_id === studentId);
  if (!st || String(st.status).toUpperCase() !== 'ACTIVE') throw new Error('Murid tidak ditemui.');
  return st;
}

function getStudentAwards(studentId) {
  const student = getStudentDetails(studentId);
  const allAwards = rowsToObjects(getSheet('AWARDS').getDataRange().getValues());
  const recipients = rowsToObjects(getSheet('RECIPIENTS').getDataRange().getValues());

  const awards = recipients
    .filter(r => r.student_id === studentId)
    .map(r => {
      const aw = allAwards.find(a => a.award_id === r.award_id);
      return (aw && String(aw.status).toUpperCase() === 'ACTIVE')
        ? Object.assign({}, aw, { remarks: r.remarks, recipient_id: r.recipient_id })
        : null;
    })
    .filter(Boolean);

  return { student: student, awards: awards };
}

function getAllAwards() {
  const cache = CacheService.getScriptCache();
  const cached = cache.get('AWARDS_JSON');
  if (cached) return JSON.parse(cached);

  const awards = rowsToObjects(getSheet('AWARDS').getDataRange().getValues())
    .filter(a => String(a.status).toUpperCase() === 'ACTIVE');
  const recipients = rowsToObjects(getSheet('RECIPIENTS').getDataRange().getValues());

  const enriched = awards.map(a => Object.assign({}, a, {
    recipient_count: recipients.filter(r => r.award_id === a.award_id).length
  }));

  cache.put('AWARDS_JSON', JSON.stringify(enriched), CACHE_TTL_SECONDS);
  return enriched;
}

function getAwardDetails(awardId) {
  const awards = rowsToObjects(getSheet('AWARDS').getDataRange().getValues());
  const aw = awards.find(a => a.award_id === awardId);
  if (!aw || String(aw.status).toUpperCase() !== 'ACTIVE') throw new Error('Anugerah tidak ditemui.');
  return aw;
}

function getAwardRecipients(awardId) {
  const award = getAwardDetails(awardId);
  const students = getAllStudents();
  const recipients = rowsToObjects(getSheet('RECIPIENTS').getDataRange().getValues())
    .filter(r => r.award_id === awardId)
    .map(r => {
      const st = students.find(s => s.student_id === r.student_id);
      return (st && String(st.status).toUpperCase() === 'ACTIVE') ? {
        recipient_id: r.recipient_id,
        student_id: st.student_id,
        student_name: st.student_name,
        class: st.class,
        remarks: r.remarks
      } : null;
    })
    .filter(Boolean);

  return { award: award, recipients: recipients };
}

function getAllRecipientsEnriched() {
  const students = getAllStudents();
  const awards = rowsToObjects(getSheet('AWARDS').getDataRange().getValues());
  const recipients = rowsToObjects(getSheet('RECIPIENTS').getDataRange().getValues());
  return recipients.map(r => {
    const st = students.find(s => s.student_id === r.student_id) || {};
    const aw = awards.find(a => a.award_id === r.award_id) || {};
    return Object.assign({}, r, {
      student_name: st.student_name || r.student_id,
      class: st.class || '-',
      award_name: aw.award_name || r.award_id
    });
  });
}

function getDashboardStatistics() {
  const settings = getSystemSettings();
  const students = getAllStudents().filter(s => s.status === 'ACTIVE');
  const awards = rowsToObjects(getSheet('AWARDS').getDataRange().getValues()).filter(a => a.status === 'ACTIVE');
  const recipients = rowsToObjects(getSheet('RECIPIENTS').getDataRange().getValues());
  const logs = getAdminLogs().slice(0, 6);
  return {
    totalStudents: students.length,
    totalAwards: awards.length,
    totalRecipients: recipients.length,
    systemStatus: settings.SYSTEM_STATUS || 'ACTIVE',
    recentLogs: logs
  };
}

function getAdminLogs() {
  const rows = rowsToObjects(getSheet('ADMIN_LOG').getDataRange().getValues());
  return rows.reverse().slice(0, 100);
}

// ----------------------------------------------------------------------------
// 4. CORE WRITE FUNCTIONS (WITH LOCKSERVICE & CACHE INVALIDATION)
// ----------------------------------------------------------------------------
function addStudent(data, adminUser) {
  if (!data.student_name || !data.class) throw new Error('Nama dan kelas murid diperlukan.');
  return withLock(() => {
    const sheet = getSheet('STUDENTS');
    const existing = rowsToObjects(sheet.getDataRange().getValues());
    const dup = existing.some(s => normalizeName(s.student_name) === normalizeName(data.student_name) && s.class.toLowerCase() === data.class.toLowerCase());
    if (dup) throw new Error('Rekod murid ini sudah wujud.');

    const newId = 'ST' + Utilities.formatDate(new Date(), 'Asia/Kuala_Lumpur', 'MMddHHmmss').slice(-5);
    sheet.appendRow([newId, data.student_name.trim(), data.class.trim(), 'ACTIVE']);
    logActivity('ADD_STUDENT', 'Tambah murid: ' + data.student_name, adminUser);
    return { student_id: newId };
  });
}

function updateStudent(data, adminUser) {
  if (!data.student_id) throw new Error('student_id diperlukan.');
  return withLock(() => {
    const sheet = getSheet('STUDENTS');
    const rows = sheet.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][0]) === String(data.student_id)) {
        sheet.getRange(i + 1, 2, 1, 3).setValues([[data.student_name.trim(), data.class.trim(), data.status || 'ACTIVE']]);
        logActivity('UPDATE_STUDENT', 'Kemas kini murid: ' + data.student_id, adminUser);
        return { student_id: data.student_id };
      }
    }
    throw new Error('Murid tidak ditemui.');
  });
}

function deleteStudent(studentId, adminUser) {
  return withLock(() => {
    deleteRowsByColumnValue('STUDENTS', 0, studentId);
    deleteRowsByColumnValue('RECIPIENTS', 1, studentId);
    invalidateCache();
    logActivity('DELETE_STUDENT', 'Padam murid: ' + studentId, adminUser);
    return { student_id: studentId };
  });
}

function addAward(data, adminUser) {
  if (!data.award_name) throw new Error('Nama anugerah diperlukan.');
  return withLock(() => {
    const sheet = getSheet('AWARDS');
    const newId = 'AW' + Utilities.formatDate(new Date(), 'Asia/Kuala_Lumpur', 'HHmmss').slice(-4);
    sheet.appendRow([newId, data.award_name.trim(), (data.description || '').trim(), data.icon || 'trophy', data.category || 'Akademik', 'ACTIVE']);
    invalidateCache();
    logActivity('ADD_AWARD', 'Tambah anugerah: ' + data.award_name, adminUser);
    return { award_id: newId };
  });
}

function updateAward(data, adminUser) {
  return withLock(() => {
    const sheet = getSheet('AWARDS');
    const rows = sheet.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][0]) === String(data.award_id)) {
        sheet.getRange(i + 1, 2, 1, 4).setValues([[data.award_name.trim(), (data.description || '').trim(), data.icon || 'trophy', data.category || 'Akademik']]);
        invalidateCache();
        logActivity('UPDATE_AWARD', 'Kemas kini anugerah: ' + data.award_id, adminUser);
        return { award_id: data.award_id };
      }
    }
    throw new Error('Anugerah tidak ditemui.');
  });
}

function deleteAward(awardId, adminUser) {
  return withLock(() => {
    deleteRowsByColumnValue('AWARDS', 0, awardId);
    deleteRowsByColumnValue('RECIPIENTS', 2, awardId);
    invalidateCache();
    logActivity('DELETE_AWARD', 'Padam anugerah: ' + awardId, adminUser);
    return { award_id: awardId };
  });
}

function assignAward(studentId, awardId, remarks, adminUser) {
  if (!studentId || !awardId) throw new Error('student_id dan award_id diperlukan.');
  return withLock(() => {
    const sheet = getSheet('RECIPIENTS');
    const existing = rowsToObjects(sheet.getDataRange().getValues());
    if (existing.some(r => r.student_id === studentId && r.award_id === awardId)) {
      throw new Error('Murid ini sudah menerima anugerah tersebut.');
    }
    const newId = 'RC' + Utilities.formatDate(new Date(), 'Asia/Kuala_Lumpur', 'MMddHHmmss').slice(-5);
    sheet.appendRow([newId, studentId, awardId, (remarks || '').trim()]);
    invalidateCache();
    logActivity('ASSIGN_AWARD', 'Agih ' + awardId + ' kepada ' + studentId, adminUser);
    return { recipient_id: newId };
  });
}

function removeAward(recipientId, adminUser) {
  return withLock(() => {
    deleteRowsByColumnValue('RECIPIENTS', 0, recipientId);
    invalidateCache();
    logActivity('REMOVE_AWARD', 'Buang rekod penerima: ' + recipientId, adminUser);
    return { recipient_id: recipientId };
  });
}

function updateSettings(data, adminUser) {
  return withLock(() => {
    const sheet = getSheet('SETTINGS');
    const rows = sheet.getDataRange().getValues();
    const keyRowMap = {};
    for (let i = 1; i < rows.length; i++) keyRowMap[String(rows[i][0]).trim()] = i + 1;

    Object.keys(data).forEach(key => {
      if (keyRowMap[key]) {
        sheet.getRange(keyRowMap[key], 2).setValue(data[key]);
      } else {
        sheet.appendRow([key, data[key]]);
      }
    });
    invalidateCache();
    logActivity('UPDATE_SETTINGS', 'Tetapan rasmi majlis dikemas kini.', adminUser);
    return getSystemSettings();
  });
}

// ----------------------------------------------------------------------------
// 5. SECURITY, AUTHENTICATION & UTILITIES
// ----------------------------------------------------------------------------
function adminLogin(username, password) {
  const props = PropertiesService.getScriptProperties();
  const validUser = props.getProperty('ADMIN_USER');
  const validSalt = props.getProperty('ADMIN_PASS_SALT');
  const validHash = props.getProperty('ADMIN_PASS_HASH');

  if (!validUser || !validSalt || !validHash) {
    throw new Error('Akaun pentadbir belum dikonfigurasikan. Hubungi pengurus sistem.');
  }

  if (String(username || '') !== validUser ||
      passwordHash(String(password || ''), validSalt) !== validHash) {
    throw new Error('Nama pengguna atau kata laluan tidak sah.');
  }

  const token = Utilities.getUuid() + Utilities.getUuid();
  CacheService.getScriptCache().put('ADMIN_TOKEN_' + token, validUser, TOKEN_TTL_SECONDS);
  logActivity('ADMIN_LOGIN', 'Log masuk pentadbir berjaya.', validUser);
  return { token: token, username: validUser, expires_in: TOKEN_TTL_SECONDS };
}

function requireAdminAuth(token) {
  if (!token) throw new Error('Akses ditolak: Tiada token pengesahan.');
  const user = CacheService.getScriptCache().get('ADMIN_TOKEN_' + token);
  if (!user) throw new Error('Sesi pentadbir telah tamat. Sila log masuk semula.');
  return user;
}

function logActivity(action, details, username) {
  try {
    const sheet = getSheet('ADMIN_LOG');
    const ts = Utilities.formatDate(new Date(), 'Asia/Kuala_Lumpur', 'yyyy-MM-dd HH:mm:ss');
    sheet.appendRow([ts, username || 'admin', action, details]);
  } catch (e) {}
}

function getSheet(name) {
  const id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  const ss = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(name);
  if (!sheet) throw new Error('Lembaran kerja tidak ditemui: ' + name);
  return sheet;
}

function rowsToObjects(rows) {
  if (!rows || rows.length < 2) return [];
  const headers = rows[0].map(h => String(h).trim());
  const out = [];
  for (let i = 1; i < rows.length; i++) {
    if (!rows[i][0]) continue;
    const obj = {};
    for (let j = 0; j < headers.length; j++) obj[headers[j]] = rows[i][j];
    out.push(obj);
  }
  return out;
}

function deleteRowsByColumnValue(sheetName, colIdx, value) {
  const sheet = getSheet(sheetName);
  const rows = sheet.getDataRange().getValues();
  for (let i = rows.length - 1; i >= 1; i--) {
    if (String(rows[i][colIdx]) === String(value)) sheet.deleteRow(i + 1);
  }
}

function normalizeName(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/\b(bin|binti|bt\.?|b\.?)\b/gi, ' ')
    .replace(/[^a-z0-9\s]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function passwordHash(password, salt) {
  // Salted iterative SHA-256. Keep this implementation and iteration count stable
  // once accounts are provisioned; change only through a planned credential migration.
  let digest = sha256Hash(String(salt) + ':' + String(password));
  for (let i = 0; i < 10000; i++) {
    digest = sha256Hash(String(salt) + ':' + digest);
  }
  return digest;
}

function sha256Hash(input) {
  const raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(input));
  return raw.map(b => ('0' + (b & 0xFF).toString(16)).slice(-2)).join('');
}

function withLock(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try { return fn(); }
  finally { lock.releaseLock(); }
}

function invalidateCache() {
  CacheService.getScriptCache().removeAll(['SETTINGS_JSON', 'AWARDS_JSON']);
}

function jsonResponse(success, message, data) {
  return ContentService
    .createTextOutput(JSON.stringify({ success: success, message: message, data: data }))
    .setMimeType(ContentService.MimeType.JSON);
}
