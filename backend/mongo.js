import mongoose from 'mongoose';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ORIGINAL_DB_PATH = path.join(__dirname, 'data', 'database.json');
const FALLBACK_DB_PATH = process.env.VERCEL 
  ? path.join('/tmp', 'database.json') 
  : ORIGINAL_DB_PATH;

const MONGODB_URI = (process.env.MONGODB_URI || '').trim();

// -------------------------------------------------------------
// MONGOOSE SCHEMAS & MODELS
// -------------------------------------------------------------
const UserSchema = new mongoose.Schema({
  id: { type: String, unique: true },
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  mobile: { type: String, sparse: true, index: true },
  password: { type: String, required: true },
  passwordChangedAt: { type: Date },
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
  walletBalance: { type: Number, default: 0 },
  paperPlan: { type: String, default: null },
  watchlist: [{ type: String }],
  createdAt: { type: Date, default: Date.now, index: true }
});

const OrderSchema = new mongoose.Schema({
  id: { type: String, unique: true },
  userId: { type: String, required: true, index: true },
  symbol: { type: String, required: true, uppercase: true },
  action: { type: String, enum: ['BUY', 'SELL'], required: true },
  quantity: { type: Number, required: true },
  price: { type: Number, required: true },
  total: { type: Number, required: true },
  exchange: { type: String, default: 'NSE' },
  orderType: { type: String, default: 'MARKET' },
  product: { type: String, default: 'CNC' },
  validity: { type: String, default: 'DAY' },
  variety: { type: String, default: 'REGULAR' },
  broker: { type: String, default: 'Zerodha Kite' },
  isDemo: { type: Boolean, default: false, index: true },
  status: { 
    type: String, 
    enum: ['PENDING', 'COMPLETE', 'EXECUTED', 'REJECTED', 'CANCELLED', 'OPEN'], 
    default: 'PENDING',
    index: true 
  },
  tag: { type: String, index: true },
  kiteOrderId: { type: String, index: true },
  exchangeOrderId: { type: String },
  statusMessage: { type: String, default: '' },
  executedPrice: { type: Number, default: null },
  filledQuantity: { type: Number, default: 0 },
  pendingQuantity: { type: Number, default: 0 },
  balanceApplied: { type: Boolean, default: false },
  timestamp: { type: Date, default: Date.now, index: true },
  updatedAt: { type: Date, default: Date.now }
});
OrderSchema.index({ userId: 1, timestamp: -1 });
OrderSchema.index({ userId: 1, status: 1, timestamp: -1 });
OrderSchema.index({ userId: 1, symbol: 1, status: 1 });

const SettingSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  value: { type: mongoose.Schema.Types.Mixed }
});

const FinancialCacheSchema = new mongoose.Schema({
  symbol: { type: String, required: true, uppercase: true, unique: true, index: true },
  data: { type: mongoose.Schema.Types.Mixed, required: true },
  updatedAt: { type: Date, default: Date.now, index: true }
});

const OtpSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true, index: true },
  purpose: { type: String, enum: ['signup', 'forgot_password'], required: true },
  otpHash: { type: String, required: true },
  payload: { type: mongoose.Schema.Types.Mixed, default: {} },
  attempts: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
  createdAt: { type: Date, default: Date.now }
});

const AdminLogSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  category: { type: String, enum: ['OTP', 'AUTH', 'ADMIN', 'TRADING'], required: true, index: true },
  action: { type: String, required: true, index: true },
  status: { type: String, enum: ['SUCCESS', 'FAILED', 'INFO'], default: 'INFO' },
  actorEmail: { type: String, default: null },
  email: { type: String, default: null },
  mobile: { type: String, default: null },
  target: { type: String, default: null },
  ip: { type: String, default: null },
  details: { type: String, default: '' },
  timestamp: { type: Date, default: Date.now, index: true }
});
AdminLogSchema.index({ category: 1, timestamp: -1 });

const RateLimitSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true, index: true },
  count: { type: Number, default: 1 },
  windowStart: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true, index: { expires: 0 } }
});

export const UserModel = mongoose.models.User || mongoose.model('User', UserSchema);
export const OrderModel = mongoose.models.Order || mongoose.model('Order', OrderSchema);
export const SettingModel = mongoose.models.Setting || mongoose.model('Setting', SettingSchema);
export const FinancialCacheModel = mongoose.models.FinancialCache || mongoose.model('FinancialCache', FinancialCacheSchema);
export const OtpModel = mongoose.models.Otp || mongoose.model('Otp', OtpSchema);
export const AdminLogModel = mongoose.models.AdminLog || mongoose.model('AdminLog', AdminLogSchema);
export const RateLimitModel = mongoose.models.RateLimit || mongoose.model('RateLimit', RateLimitSchema);

let isMongoConnected = false;
let mongoConnectPromise = null;
function handleMongoDisconnect() {
  isMongoConnected = false;
  mongoConnectPromise = null;
}

// Connect to MongoDB with connection reuse and promise pooling for serverless cold starts
export async function initMongoDB() {
  if (mongoose.connection && mongoose.connection.readyState === 1) {
    isMongoConnected = true;
    return true;
  }
  if (mongoConnectPromise) {
    return await mongoConnectPromise;
  }

  if (!MONGODB_URI) {
    isMongoConnected = false;
    return false;
  }
  mongoConnectPromise = (async () => {
    try {
      mongoose.set('strictQuery', false);
      mongoose.connection.off('disconnected', handleMongoDisconnect);
      mongoose.connection.on('disconnected', handleMongoDisconnect);
      await mongoose.connect(MONGODB_URI, {
        serverSelectionTimeoutMS: 5000,
        maxPoolSize: process.env.VERCEL ? 5 : 10,
        minPoolSize: 0
      });
      isMongoConnected = true;
      console.log('[MongoDB] Connected successfully to MongoDB Atlas');
      return true;
    } catch (err) {
      console.warn('[MongoDB] MongoDB server connection warning:', err.message);
      isMongoConnected = false;
      return false;
    } finally {
      mongoConnectPromise = null;
    }
  })();

  return await mongoConnectPromise;
}

// Fast write-invalidated in-memory read caches for sub-millisecond page loads
const userByIdCache = new Map(); // userId -> { data, ts }
const ordersCache = new Map();   // userId -> { data, ts }
const settingsCache = new Map(); // key -> { value, ts }
const financialMemCache = new Map(); // symbol -> { data, updatedAt, source, ts }
let allUsersCache = null;        // { data, ts }
const allOrdersCache = new Map(); // limit -> { data, ts }

const USER_CACHE_TTL = 30 * 1000;
const ORDERS_CACHE_TTL = 30 * 1000;
const SETTINGS_CACHE_TTL = 5 * 60 * 1000;
const ADMIN_LIST_CACHE_TTL = 15 * 1000;
const FINANCIAL_MEM_TTL = 30 * 60 * 1000;

// Resilient DAO that uses MongoDB if connected, or Local DB
export const mongoDao = {
  isConnected: () => Boolean(mongoose.connection && mongoose.connection.readyState === 1),

  // Users
  findUserByEmail: async (email) => {
    if (!mongoDao.isConnected()) await initMongoDB();
    if (mongoDao.isConnected()) {
      return await UserModel.findOne({ email: email.toLowerCase() }).lean();
    }
    const data = readLocal();
    return data.users.find(u => u.email.toLowerCase() === email.toLowerCase()) || null;
  },

  findUserById: async (id) => {
    if (!id) return null;
    const cached = userByIdCache.get(id);
    if (cached && (Date.now() - cached.ts < USER_CACHE_TTL)) {
      return cached.data;
    }
    if (!mongoDao.isConnected()) await initMongoDB();
    let user = null;
    if (mongoDao.isConnected()) {
      user = await UserModel.findOne({ id }).lean();
    } else {
      const data = readLocal();
      user = data.users.find(u => u.id === id) || null;
    }
    if (user) userByIdCache.set(id, { data: user, ts: Date.now() });
    return user;
  },

  findUserByMobile: async (mobile) => {
    const cleanMobile = String(mobile || '').replace(/\D/g, '');
    if (!cleanMobile) return null;
    if (!mongoDao.isConnected()) await initMongoDB();
    if (mongoDao.isConnected()) {
      return await UserModel.findOne({ mobile: cleanMobile }).lean();
    }
    const data = readLocal();
    return data.users.find(u => String(u.mobile || '').replace(/\D/g, '') === cleanMobile) || null;
  },

  findUserByEmailOrMobile: async (identifier) => {
    const raw = String(identifier || '').trim();
    if (!raw) return null;
    if (raw.includes('@')) {
      return await mongoDao.findUserByEmail(raw);
    }
    return await mongoDao.findUserByMobile(raw);
  },

  updateUserPassword: async (userId, hashedPassword) => {
    userByIdCache.delete(userId);
    const changedAt = new Date();
    if (!mongoDao.isConnected()) await initMongoDB();
    if (mongoDao.isConnected()) {
      return await UserModel.updateOne(
        { id: userId },
        { $set: { password: hashedPassword, passwordChangedAt: changedAt } }
      );
    }
    const data = readLocal();
    const u = data.users.find(usr => usr.id === userId);
    if (u) {
      u.password = hashedPassword;
      u.passwordChangedAt = changedAt;
    }
    writeLocal(data);
  },

  saveOtpRecord: async (key, record) => {
    if (!mongoDao.isConnected()) await initMongoDB();
    if (mongoDao.isConnected()) {
      return await OtpModel.findOneAndUpdate(
        { key },
        { ...record, key, createdAt: new Date() },
        { upsert: true, new: true }
      );
    }
    otpMemoryStore.set(key, { ...record, key, createdAt: new Date() });
  },

  getOtpRecord: async (key) => {
    if (!mongoDao.isConnected()) await initMongoDB();
    if (mongoDao.isConnected()) {
      return await OtpModel.findOne({ key });
    }
    return otpMemoryStore.get(key) || null;
  },

  incrementOtpAttempts: async (key) => {
    if (!mongoDao.isConnected()) await initMongoDB();
    if (mongoDao.isConnected()) {
      return await OtpModel.findOneAndUpdate({ key }, { $inc: { attempts: 1 } }, { new: true });
    }
    const rec = otpMemoryStore.get(key);
    if (rec) {
      rec.attempts = (rec.attempts || 0) + 1;
      otpMemoryStore.set(key, rec);
    }
    return rec || null;
  },

  deleteOtpRecord: async (key) => {
    if (!mongoDao.isConnected()) await initMongoDB();
    if (mongoDao.isConnected()) {
      return await OtpModel.deleteOne({ key });
    }
    otpMemoryStore.delete(key);
  },

  getActiveOtps: async () => {
    const now = Date.now();
    if (!mongoDao.isConnected()) await initMongoDB();
    if (mongoDao.isConnected()) {
      const docs = await OtpModel.find({ expiresAt: { $gt: new Date(now) } })
        .sort({ createdAt: -1 })
        .limit(100)
        .lean();
      return docs.map((d) => ({
        key: d.key,
        purpose: d.purpose,
        email: d.payload?.email || null,
        mobile: d.payload?.mobile || null,
        name: d.payload?.name || null,
        attempts: d.attempts || 0,
        expiresAt: d.expiresAt,
        createdAt: d.createdAt
      }));
    }
    const items = [];
    for (const [k, v] of otpMemoryStore.entries()) {
      if (v.expiresAt && new Date(v.expiresAt).getTime() > now) {
        items.push({
          key: k,
          purpose: v.purpose,
          email: v.payload?.email || null,
          mobile: v.payload?.mobile || null,
          name: v.payload?.name || null,
          attempts: v.attempts || 0,
          expiresAt: v.expiresAt,
          createdAt: v.createdAt
        });
      }
    }
    return items.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  },

  recordAdminLog: async (entry) => {
    const doc = {
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      category: entry.category || 'ADMIN',
      action: entry.action || 'EVENT',
      status: entry.status || 'INFO',
      actorEmail: entry.actorEmail || null,
      email: entry.email || null,
      mobile: entry.mobile || null,
      target: entry.target || null,
      ip: entry.ip || null,
      details: entry.details || '',
      timestamp: new Date()
    };
    if (!mongoDao.isConnected()) await initMongoDB();
    if (mongoDao.isConnected()) {
      try {
        const m = new AdminLogModel(doc);
        await m.save();
        return doc;
      } catch (e) {
        console.warn('[AdminLog] MongoDB save error:', e.message);
      }
    }
    const data = readLocal();
    data.adminLogs = Array.isArray(data.adminLogs) ? data.adminLogs : [];
    data.adminLogs.unshift(doc);
    if (data.adminLogs.length > 500) data.adminLogs.length = 500;
    writeLocal(data);
    return doc;
  },

  getAdminLogs: async ({ category = 'ALL', limit = 150 } = {}) => {
    const cleanCat = String(category || 'ALL').toUpperCase();
    if (!mongoDao.isConnected()) await initMongoDB();
    if (mongoDao.isConnected()) {
      const query = cleanCat !== 'ALL' ? { category: cleanCat } : {};
      return await AdminLogModel.find(query).sort({ timestamp: -1 }).limit(limit).lean();
    }
    const data = readLocal();
    const logs = Array.isArray(data.adminLogs) ? data.adminLogs : [];
    const filtered = cleanCat !== 'ALL' ? logs.filter((l) => l.category === cleanCat) : logs;
    return filtered.slice(0, limit);
  },

  createUser: async (userObj) => {
    if (userObj?.id) userByIdCache.set(userObj.id, { data: userObj, ts: Date.now() });
    allUsersCache = null;
    if (!mongoDao.isConnected()) await initMongoDB();
    if (mongoDao.isConnected()) {
      const u = new UserModel(userObj);
      return await u.save();
    }
    const data = readLocal();
    data.users.push(userObj);
    data.watchlists[userObj.id] = userObj.watchlist || [];
    writeLocal(data);
    return userObj;
  },

  getAllUsers: async () => {
    if (allUsersCache && (Date.now() - allUsersCache.ts < ADMIN_LIST_CACHE_TTL)) {
      return allUsersCache.data;
    }
    if (!mongoDao.isConnected()) await initMongoDB();
    let list = [];
    if (mongoDao.isConnected()) {
      list = await UserModel.find({}, { password: 0 }).sort({ createdAt: -1 }).lean();
    } else {
      const data = readLocal();
      list = [...(data.users || [])]
        .map(({ password, ...rest }) => rest)
        .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    }
    allUsersCache = { data: list, ts: Date.now() };
    return list;
  },

  updateUserRole: async (userId, role) => {
    userByIdCache.delete(userId);
    allUsersCache = null;
    const cleanRole = role === 'admin' ? 'admin' : 'user';
    if (!mongoDao.isConnected()) await initMongoDB();
    if (mongoDao.isConnected()) {
      return await UserModel.findOneAndUpdate(
        { id: userId },
        { $set: { role: cleanRole } },
        { new: true }
      ).lean();
    }
    const data = readLocal();
    const u = data.users.find(usr => usr.id === userId);
    if (u) u.role = cleanRole;
    writeLocal(data);
    return u || null;
  },

  deleteUserById: async (userId) => {
    userByIdCache.delete(userId);
    allUsersCache = null;
    if (!mongoDao.isConnected()) await initMongoDB();
    if (mongoDao.isConnected()) {
      const res = await UserModel.deleteOne({ id: userId });
      return res.deletedCount > 0;
    }
    const data = readLocal();
    const before = data.users.length;
    data.users = data.users.filter((usr) => usr.id !== userId);
    if (data.watchlists) delete data.watchlists[userId];
    writeLocal(data);
    return data.users.length < before;
  },

  updateUserBalance: async (userId, newBalance) => {
    userByIdCache.delete(userId);
    allUsersCache = null;
    if (!mongoDao.isConnected()) await initMongoDB();
    if (mongoDao.isConnected()) {
      return await UserModel.updateOne({ id: userId }, { $set: { walletBalance: newBalance } });
    }
    const data = readLocal();
    const u = data.users.find(usr => usr.id === userId);
    if (u) u.walletBalance = newBalance;
    writeLocal(data);
  },

  atomicDeductUserBalance: async (userId, amount) => {
    const cleanAmount = Number(Number(amount || 0).toFixed(2));
    if (!Number.isFinite(cleanAmount) || cleanAmount < 0) return null;
    userByIdCache.delete(userId);
    allUsersCache = null;
    if (!mongoDao.isConnected()) await initMongoDB();
    if (mongoDao.isConnected()) {
      const updated = await UserModel.findOneAndUpdate(
        { id: userId, walletBalance: { $gte: cleanAmount } },
        [{ $set: { walletBalance: { $max: [0, { $round: [{ $subtract: ['$walletBalance', cleanAmount] }, 2] }] } } }],
        { returnDocument: 'after', updatePipeline: true }
      ).lean();
      return updated || null;
    }
    const data = readLocal();
    const u = data.users.find(usr => usr.id === userId);
    if (!u || Number(u.walletBalance ?? 0) < cleanAmount) return null;
    u.walletBalance = Math.max(0, Number((Number(u.walletBalance) - cleanAmount).toFixed(2)));
    writeLocal(data);
    return u;
  },

  atomicCreditUserBalance: async (userId, amount) => {
    const cleanAmount = Number(Number(amount || 0).toFixed(2));
    if (!Number.isFinite(cleanAmount)) return null;
    userByIdCache.delete(userId);
    allUsersCache = null;
    if (!mongoDao.isConnected()) await initMongoDB();
    if (mongoDao.isConnected()) {
      const updated = await UserModel.findOneAndUpdate(
        { id: userId },
        [{ $set: { walletBalance: { $max: [0, { $round: [{ $add: [{ $ifNull: ['$walletBalance', 0] }, cleanAmount] }, 2] }] } } }],
        { returnDocument: 'after', updatePipeline: true }
      ).lean();
      return updated || null;
    }
    const data = readLocal();
    const u = data.users.find(usr => usr.id === userId);
    if (!u) return null;
    u.walletBalance = Math.max(0, Number((Number(u.walletBalance ?? 0) + cleanAmount).toFixed(2)));
    writeLocal(data);
    return u;
  },

  consumeRateLimit: async (key, maxAttempts, windowMs) => {
    const now = Date.now();
    if (!mongoDao.isConnected()) await initMongoDB();
    if (mongoDao.isConnected()) {
      try {
        const doc = await RateLimitModel.findOneAndUpdate(
          { key, expiresAt: { $gt: new Date(now) } },
          { $inc: { count: 1 } },
          { new: true }
        ).lean();
        if (doc) {
          if (doc.count > maxAttempts) {
            const retryAfterSec = Math.max(1, Math.ceil((new Date(doc.expiresAt).getTime() - now) / 1000));
            return { allowed: false, retryAfterSec };
          }
          return { allowed: true, retryAfterSec: 0 };
        }
        await RateLimitModel.findOneAndUpdate(
          { key },
          { $set: { count: 1, windowStart: new Date(now), expiresAt: new Date(now + windowMs) } },
          { upsert: true, new: true }
        );
        return { allowed: true, retryAfterSec: 0 };
      } catch (_) {
        return null; // fall back to in-memory limiter if DB hiccups
      }
    }
    return null;
  },

  updateUserPaperPlan: async (userId, planName, newBalance) => {
    userByIdCache.delete(userId);
    allUsersCache = null;
    if (!mongoDao.isConnected()) await initMongoDB();
    if (mongoDao.isConnected()) {
      return await UserModel.findOneAndUpdate(
        { id: userId },
        { $set: { paperPlan: planName, walletBalance: newBalance } },
        { new: true }
      ).lean();
    }
    const data = readLocal();
    const u = data.users.find(usr => usr.id === userId);
    if (u) {
      u.paperPlan = planName;
      u.walletBalance = newBalance;
    }
    writeLocal(data);
    return u || null;
  },

  resetAllPaperAccounts: async () => {
    userByIdCache.clear();
    ordersCache.clear();
    allUsersCache = null;
    allOrdersCache.clear();
    if (!mongoDao.isConnected()) await initMongoDB();
    let clearedOrders = 0;
    let updatedUsers = 0;
    if (mongoDao.isConnected()) {
      const uRes = await UserModel.updateMany({}, { $set: { walletBalance: 0, paperPlan: null } });
      const oRes = await OrderModel.deleteMany({
        $or: [
          { isDemo: true },
          { broker: { $regex: /demo|virtual/i } }
        ]
      });
      updatedUsers = uRes.modifiedCount || 0;
      clearedOrders = oRes.deletedCount || 0;
    }
    const data = readLocal();
    if (Array.isArray(data.users)) {
      data.users.forEach((u) => {
        u.walletBalance = 0;
        u.paperPlan = null;
      });
    }
    if (Array.isArray(data.trades)) {
      data.trades = data.trades.filter(
        (t) =>
          !t.isDemo &&
          !(t.broker && (String(t.broker).toLowerCase().includes('demo') || String(t.broker).toLowerCase().includes('virtual')))
      );
    }
    writeLocal(data);
    return { updatedUsers, clearedOrders };
  },

  // Watchlist
  getWatchlist: async (userId) => {
    const u = await mongoDao.findUserById(userId);
    if (u && Array.isArray(u.watchlist)) return u.watchlist;
    if (!mongoDao.isConnected()) {
      const data = readLocal();
      return data.watchlists[userId] || [];
    }
    return [];
  },

  updateWatchlist: async (userId, watchlist) => {
    userByIdCache.delete(userId);
    if (!mongoDao.isConnected()) await initMongoDB();
    if (mongoDao.isConnected()) {
      await UserModel.updateOne({ id: userId }, { $set: { watchlist } });
      return watchlist;
    }
    const data = readLocal();
    data.watchlists[userId] = watchlist;
    writeLocal(data);
    return watchlist;
  },

  // Orders
  getOrders: async (userId) => {
    const cached = ordersCache.get(userId);
    if (cached && (Date.now() - cached.ts < ORDERS_CACHE_TTL)) {
      return cached.data;
    }
    if (!mongoDao.isConnected()) await initMongoDB();
    let list = [];
    if (mongoDao.isConnected()) {
      list = await OrderModel.find({ userId }).sort({ timestamp: -1 }).lean();
    } else {
      const data = readLocal();
      list = (data.trades || []).filter(t => t.userId === userId).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    }
    ordersCache.set(userId, { data: list, ts: Date.now() });
    return list;
  },

  clearOrders: async (userId, { paperOnly = true } = {}) => {
    ordersCache.delete(userId);
    allOrdersCache.clear();
    if (!mongoDao.isConnected()) await initMongoDB();
    if (mongoDao.isConnected()) {
      const filter = paperOnly
        ? { userId, $or: [{ isDemo: true }, { broker: { $regex: /demo|virtual/i } }] }
        : { userId };
      await OrderModel.deleteMany(filter);
      return true;
    }
    const data = readLocal();
    data.trades = (data.trades || []).filter((t) => {
      if (t.userId !== userId) return true;
      if (!paperOnly) return false;
      const isVirt = Boolean(t.isDemo || (t.broker && /demo|virtual/i.test(String(t.broker))));
      return !isVirt;
    });
    writeLocal(data);
    return true;
  },

  createOrder: async (orderObj) => {
    if (orderObj?.userId) ordersCache.delete(orderObj.userId);
    allOrdersCache.clear();
    if (!mongoDao.isConnected()) await initMongoDB();
    if (mongoDao.isConnected()) {
      const o = new OrderModel(orderObj);
      return await o.save();
    }
    const data = readLocal();
    if (!data.trades) data.trades = [];
    data.trades.push(orderObj);
    writeLocal(data);
    return orderObj;
  },

  findOrderById: async (id) => {
    if (!mongoDao.isConnected()) await initMongoDB();
    if (mongoDao.isConnected()) {
      return await OrderModel.findOne({ id }).lean();
    }
    const data = readLocal();
    return (data.trades || []).find(t => t.id === id) || null;
  },

  getAllOrders: async (limit = 200) => {
    const cached = allOrdersCache.get(limit);
    if (cached && (Date.now() - cached.ts < ADMIN_LIST_CACHE_TTL)) {
      return cached.data;
    }
    if (!mongoDao.isConnected()) await initMongoDB();
    let list = [];
    if (mongoDao.isConnected()) {
      list = await OrderModel.find({}).sort({ timestamp: -1 }).limit(limit).lean();
    } else {
      const data = readLocal();
      list = [...(data.trades || [])]
        .sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0))
        .slice(0, limit);
    }
    allOrdersCache.set(limit, { data: list, ts: Date.now() });
    return list;
  },

  findOrderByTagOrKiteId: async (identifier) => {
    if (!identifier) return null;
    if (!mongoDao.isConnected()) await initMongoDB();
    if (mongoDao.isConnected()) {
      return await OrderModel.findOne({
        $or: [
          { id: identifier },
          { tag: identifier },
          { kiteOrderId: identifier }
        ]
      }).lean();
    }
    const data = readLocal();
    return (data.trades || []).find(t => 
      t.id === identifier || 
      t.tag === identifier || 
      t.kiteOrderId === identifier
    ) || null;
  },

  updateOrder: async (id, updates) => {
    allOrdersCache.clear();
    const cleanUpdates = { ...updates, updatedAt: new Date() };
    if (!mongoDao.isConnected()) await initMongoDB();
    if (mongoDao.isConnected()) {
      const updated = await OrderModel.findOneAndUpdate(
        { id },
        { $set: cleanUpdates },
        { returnDocument: 'after' }
      ).lean();
      if (updated?.userId) {
        ordersCache.delete(updated.userId);
      } else {
        ordersCache.clear();
      }
      return updated;
    }
    const data = readLocal();
    if (!data.trades) data.trades = [];
    const idx = data.trades.findIndex(t => t.id === id);
    if (idx !== -1) {
      data.trades[idx] = { ...data.trades[idx], ...cleanUpdates };
      if (data.trades[idx]?.userId) ordersCache.delete(data.trades[idx].userId);
      writeLocal(data);
      return data.trades[idx];
    }
    return null;
  },

  // Settings
  getSetting: async (key, defaultVal = '') => {
    const cached = settingsCache.get(key);
    if (cached && (Date.now() - cached.ts < SETTINGS_CACHE_TTL)) {
      return cached.value !== undefined ? cached.value : defaultVal;
    }
    if (!mongoDao.isConnected()) await initMongoDB();
    let val = defaultVal;
    if (mongoDao.isConnected()) {
      const s = await SettingModel.findOne({ key }).lean();
      val = s ? s.value : defaultVal;
    } else {
      const data = readLocal();
      val = data.settings?.[key] !== undefined ? data.settings[key] : defaultVal;
    }
    settingsCache.set(key, { value: val, ts: Date.now() });
    return val;
  },

  setSetting: async (key, value) => {
    settingsCache.set(key, { value, ts: Date.now() });
    if (!mongoDao.isConnected()) await initMongoDB();
    if (mongoDao.isConnected()) {
      await SettingModel.findOneAndUpdate({ key }, { value }, { upsert: true });
      return value;
    }
    const data = readLocal();
    if (!data.settings) data.settings = {};
    data.settings[key] = value;
    writeLocal(data);
    return value;
  },

  // -------------------------------------------------------------
  // FINANCIAL STATEMENTS & BSE DISCLOSURES DATABASE CACHE (24H TTL)
  // -------------------------------------------------------------
  getCachedFinancials: async (symbol, maxAgeMs = 24 * 60 * 60 * 1000) => {
    const cleanSym = (symbol || '').trim().toUpperCase().replace('.NS', '').replace('.BO', '');
    if (!cleanSym) return null;

    const mem = financialMemCache.get(cleanSym);
    if (mem && (Date.now() - mem.ts < FINANCIAL_MEM_TTL)) {
      return {
        data: mem.data,
        updatedAt: mem.updatedAt,
        source: mem.source
      };
    }

    if (!mongoDao.isConnected()) await initMongoDB();
    if (mongoDao.isConnected()) {
      try {
        const cached = await FinancialCacheModel.findOne({ symbol: cleanSym }).lean();
        if (cached && cached.updatedAt && (Date.now() - new Date(cached.updatedAt).getTime() < maxAgeMs)) {
          const entry = {
            data: cached.data,
            updatedAt: cached.updatedAt,
            source: 'MongoDB Atlas 24H Cache'
          };
          financialMemCache.set(cleanSym, { ...entry, ts: Date.now() });
          return entry;
        }
      } catch (err) {
        console.warn(`[MongoDB] Error reading financials cache for ${cleanSym}:`, err.message);
      }
    }

    const local = readLocal();
    const entry = local.financialCache?.[cleanSym];
    if (entry && entry.updatedAt && (Date.now() - new Date(entry.updatedAt).getTime() < maxAgeMs)) {
      const res = {
        data: entry.data,
        updatedAt: entry.updatedAt,
        source: 'Local Persistent Cache'
      };
      financialMemCache.set(cleanSym, { ...res, ts: Date.now() });
      return res;
    }
    return null;
  },

  saveCachedFinancials: async (symbol, financialsData) => {
    const cleanSym = (symbol || '').trim().toUpperCase().replace('.NS', '').replace('.BO', '');
    if (!cleanSym || !financialsData) return;

    financialMemCache.set(cleanSym, {
      data: financialsData,
      updatedAt: new Date(),
      source: 'Memory + MongoDB Cache',
      ts: Date.now()
    });

    if (!mongoDao.isConnected()) await initMongoDB();
    if (mongoDao.isConnected()) {
      try {
        // Use updateOne so Atlas does not serialize & return the entire 100-300KB document over the wire
        await FinancialCacheModel.updateOne(
          { symbol: cleanSym },
          { $set: { data: financialsData, updatedAt: new Date() } },
          { upsert: true }
        );
      } catch (err) {
        console.warn(`[MongoDB] Error saving financials cache for ${cleanSym}:`, err.message);
      }
      return;
    }

    const local = readLocal();
    if (!local.financialCache) local.financialCache = {};
    local.financialCache[cleanSym] = {
      data: financialsData,
      updatedAt: new Date()
    };
    writeLocal(local);
  }
};

const otpMemoryStore = new Map();
let memoryFallback = null;

function readLocal() {
  if (memoryFallback) return memoryFallback;
  try {
    if (fs.existsSync(FALLBACK_DB_PATH)) {
      memoryFallback = JSON.parse(fs.readFileSync(FALLBACK_DB_PATH, 'utf-8'));
      return memoryFallback;
    } else if (fs.existsSync(ORIGINAL_DB_PATH)) {
      memoryFallback = JSON.parse(fs.readFileSync(ORIGINAL_DB_PATH, 'utf-8'));
      return memoryFallback;
    }
  } catch (e) {}
  memoryFallback = { users: [], watchlists: {}, trades: [], settings: {} };
  return memoryFallback;
}

let localWriteQueue = Promise.resolve();
function writeLocal(d) {
  memoryFallback = d;
  localWriteQueue = localWriteQueue
    .then(async () => {
      const dir = path.dirname(FALLBACK_DB_PATH);
      await fs.promises.mkdir(dir, { recursive: true });
      await fs.promises.writeFile(FALLBACK_DB_PATH, JSON.stringify(d, null, 2));
    })
    .catch((e) => {
      console.warn('writeLocal note (in-memory preserved):', e.message);
    });
}
