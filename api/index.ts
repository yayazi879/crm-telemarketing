/**
 * CRM Telemarketing System - Main API Server
 * 使用 Excel 文件存储，无需数据库
 */
import express from 'express';
import type { Request, Response } from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import storage from './storage/excelStorage.js';
import { authMiddleware, JWT_SECRET } from './middleware/auth.js';
import type { AuthRequest } from './middleware/auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app: express.Application = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Helper for standard responses
const success = (data: any = null, message = 'success') => ({
  code: 0,
  data,
  message,
});

const error = (message: string, code = 1) => ({
  code,
  message,
});

// ============================================================
// Authentication Routes
// ============================================================

// POST /api/auth/login
app.post('/api/auth/login', (req: Request, res: Response) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.json(error('用户名和密码不能为空'));
    }

    const user = storage.users.find(u => u.username === username);

    if (!user) {
      return res.json(error('用户名或密码错误'));
    }

    const valid = bcrypt.compareSync(password, user.password);
    if (!valid) {
      return res.json(error('用户名或密码错误'));
    }

    const token = jwt.sign(
      { id: user.id, username: user.username, name: user.name, role: user.role },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    return res.json(
      success({
        token,
        user: {
          id: user.id,
          username: user.username,
          name: user.name,
          role: user.role,
          phone: user.phone,
        },
      })
    );
  } catch (err: any) {
    return res.status(500).json(error(err.message));
  }
});

// GET /api/auth/me
app.get('/api/auth/me', authMiddleware, (req: AuthRequest, res: Response) => {
  try {
    const user = storage.users.getById(req.user!.id);
    if (!user) {
      return res.json(error('用户不存在'));
    }
    const { password, ...userWithoutPassword } = user;
    return res.json(success(userWithoutPassword));
  } catch (err: any) {
    return res.status(500).json(error(err.message));
  }
});

// ============================================================
// Task Routes
// ============================================================

// GET /api/tasks
app.get('/api/tasks', authMiddleware, (req: Request, res: Response) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 10;
    const status = req.query.status as string;

    let allTasks = storage.tasks.getAll();
    
    if (status) {
      allTasks = allTasks.filter(t => t.status === status);
    }

    const total = allTasks.length;
    const offset = (page - 1) * pageSize;
    const tasks = allTasks
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(offset, offset + pageSize)
      .map(t => {
        const creator = storage.users.getById(t.created_by);
        return { ...t, created_by_name: creator?.name || '未知' };
      });

    return res.json(
      success({
        list: tasks,
        total,
        page,
        pageSize,
      })
    );
  } catch (err: any) {
    return res.status(500).json(error(err.message));
  }
});

// POST /api/tasks
app.post('/api/tasks', authMiddleware, (req: AuthRequest, res: Response) => {
  try {
    const { name, description, strategy } = req.body;

    if (!name) {
      return res.json(error('任务名称不能为空'));
    }

    const task = storage.tasks.insert({
      name,
      description: description || null,
      strategy: strategy || null,
      status: 'pending',
      total_numbers: 0,
      completed_numbers: 0,
      created_by: req.user!.id,
      start_time: null,
      end_time: null,
      created_at: new Date().toISOString(),
    });

    return res.json(success(task));
  } catch (err: any) {
    return res.status(500).json(error(err.message));
  }
});

// GET /api/tasks/:id
app.get('/api/tasks/:id', authMiddleware, (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    const task = storage.tasks.getById(id);

    if (!task) {
      return res.json(error('任务不存在'));
    }

    const creator = storage.users.getById(task.created_by);
    const taskNumbers = storage.taskNumbers.filter(tn => tn.task_id === id);
    
    const stats = {
      total: taskNumbers.length,
      completed: taskNumbers.filter(tn => tn.status === 'completed').length,
      calling: taskNumbers.filter(tn => tn.status === 'calling').length,
      pending: taskNumbers.filter(tn => tn.status === 'pending').length,
    };

    return res.json(success({ ...task, created_by_name: creator?.name || '未知', stats }));
  } catch (err: any) {
    return res.status(500).json(error(err.message));
  }
});

// POST /api/tasks/:id/numbers
app.post('/api/tasks/:id/numbers', authMiddleware, (req: Request, res: Response) => {
  try {
    const taskId = parseInt(req.params.id);
    const { numbers } = req.body;

    if (!Array.isArray(numbers) || numbers.length === 0) {
      return res.json(error('号码列表不能为空'));
    }

    const task = storage.tasks.getById(taskId);
    if (!task) {
      return res.json(error('任务不存在'));
    }

    for (const num of numbers) {
      storage.taskNumbers.insert({
        task_id: taskId,
        phone_number: num,
        status: 'pending',
        customer_id: null,
        last_call_time: null,
        created_at: new Date().toISOString(),
      });
    }

    const total = storage.taskNumbers.count(tn => tn.task_id === taskId);
    storage.tasks.update(taskId, { total_numbers: total });

    return res.json(success({ imported: numbers.length, total }));
  } catch (err: any) {
    return res.status(500).json(error(err.message));
  }
});

// POST /api/tasks/:id/start
app.post('/api/tasks/:id/start', authMiddleware, (req: Request, res: Response) => {
  try {
    const taskId = parseInt(req.params.id);
    const task = storage.tasks.getById(taskId);

    if (!task) {
      return res.json(error('任务不存在'));
    }

    if (task.status === 'running') {
      return res.json(error('任务已在运行中'));
    }

    const updated = storage.tasks.update(taskId, {
      status: 'running',
      start_time: new Date().toISOString(),
    });

    return res.json(success(updated));
  } catch (err: any) {
    return res.status(500).json(error(err.message));
  }
});

// POST /api/tasks/:id/pause
app.post('/api/tasks/:id/pause', authMiddleware, (req: Request, res: Response) => {
  try {
    const taskId = parseInt(req.params.id);
    const task = storage.tasks.getById(taskId);

    if (!task) {
      return res.json(error('任务不存在'));
    }

    if (task.status !== 'running') {
      return res.json(error('任务未在运行中'));
    }

    const updated = storage.tasks.update(taskId, { status: 'paused' });
    return res.json(success(updated));
  } catch (err: any) {
    return res.status(500).json(error(err.message));
  }
});

// GET /api/tasks/:id/current
app.get('/api/tasks/:id/current', authMiddleware, (req: Request, res: Response) => {
  try {
    const taskId = parseInt(req.params.id);

    // 获取任务信息
    const task = storage.tasks.getById(taskId);
    if (!task) {
      return res.json(error('任务不存在'));
    }

    // 获取所有任务号码
    const allNumbers = storage.taskNumbers.filter(tn => tn.task_id === taskId);
    
    // 获取当前待拨打的号码
    const currentNumber = allNumbers
      .filter(tn => tn.status === 'pending')
      .sort((a, b) => a.id - b.id)[0];

    // 计算统计数据
    const called = allNumbers.filter(tn => tn.status !== 'pending').length;
    const remaining = allNumbers.filter(tn => tn.status === 'pending').length;
    const connected = allNumbers.filter(tn => tn.status === 'connected' || tn.status === 'completed').length;

    if (!currentNumber) {
      return res.json(success({
        phoneNumber: null,
        currentIndex: called,
        totalNumbers: allNumbers.length,
        taskName: task.name,
        connectedCount: connected,
        stats: { called, remaining, connected }
      }, '所有号码已拨打完毕'));
    }

    // 更新为拨打中
    const updated = storage.taskNumbers.update(currentNumber.id, {
      status: 'calling',
      last_call_time: new Date().toISOString(),
    });

    return res.json(success({
      numberId: currentNumber.id,
      phoneNumber: currentNumber.phone_number,
      currentIndex: called + 1,
      totalNumbers: allNumbers.length,
      taskName: task.name,
      connectedCount: connected,
      stats: { called, remaining: remaining - 1, connected }
    }));
  } catch (err: any) {
    return res.status(500).json(error(err.message));
  }
});

// POST /api/tasks/:id/result
app.post('/api/tasks/:id/result', authMiddleware, (req: AuthRequest, res: Response) => {
  try {
    const taskId = parseInt(req.params.id);
    const { numberId, status, duration, note } = req.body;

    if (!numberId || !status) {
      return res.json(error('缺少必要参数'));
    }

    storage.taskNumbers.update(numberId, {
      status,
      last_call_time: new Date().toISOString(),
    });

    const taskNumber = storage.taskNumbers.getById(numberId);
    if (!taskNumber) {
      return res.json(error('号码不存在'));
    }

    let customer = storage.customers.find(c => c.phone === taskNumber.phone_number);

    if (!customer) {
      customer = storage.customers.insert({
        name: null,
        phone: taskNumber.phone_number,
        company: null,
        level: null,
        tags: null,
        owner_id: req.user!.id,
        last_follow_time: null,
        next_follow_time: null,
        created_at: new Date().toISOString(),
      });

      storage.taskNumbers.update(numberId, { customer_id: customer.id });
    }

    storage.callRecords.insert({
      task_id: taskId,
      user_id: req.user!.id,
      customer_id: customer.id,
      phone_number: taskNumber.phone_number,
      status,
      duration: duration || 0,
      note: note || null,
      call_time: new Date().toISOString(),
    });

    const completed = storage.taskNumbers.count(
      tn => tn.task_id === taskId && (tn.status === 'completed' || tn.status === 'connected')
    );
    storage.tasks.update(taskId, { completed_numbers: completed });

    storage.customers.update(customer.id, {
      last_follow_time: new Date().toISOString(),
    });

    return res.json(success({ callRecorded: true }));
  } catch (err: any) {
    return res.status(500).json(error(err.message));
  }
});

// ============================================================
// Customer Routes
// ============================================================

// GET /api/customers
app.get('/api/customers', authMiddleware, (req: Request, res: Response) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 20;
    const keyword = req.query.keyword as string;
    const level = req.query.level as string;

    let allCustomers = storage.customers.getAll();

    if (keyword) {
      const kw = keyword.toLowerCase();
      allCustomers = allCustomers.filter(
        c => 
          (c.name && c.name.toLowerCase().includes(kw)) ||
          c.phone.includes(kw) ||
          (c.company && c.company.toLowerCase().includes(kw))
      );
    }

    if (level) {
      allCustomers = allCustomers.filter(c => c.level === level);
    }

    const total = allCustomers.length;
    const offset = (page - 1) * pageSize;
    const customers = allCustomers
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(offset, offset + pageSize)
      .map(c => {
        const owner = storage.users.getById(c.owner_id);
        return { ...c, owner_name: owner?.name || '未知' };
      });

    return res.json(success({ list: customers, total, page, pageSize }));
  } catch (err: any) {
    return res.status(500).json(error(err.message));
  }
});

// POST /api/customers
app.post('/api/customers', authMiddleware, (req: AuthRequest, res: Response) => {
  try {
    const { name, phone, company, level, tags } = req.body;

    if (!phone) {
      return res.json(error('手机号不能为空'));
    }

    const customer = storage.customers.insert({
      name: name || null,
      phone,
      company: company || null,
      level: level || null,
      tags: tags || null,
      owner_id: req.user!.id,
      last_follow_time: null,
      next_follow_time: null,
      created_at: new Date().toISOString(),
    });

    return res.json(success(customer));
  } catch (err: any) {
    return res.status(500).json(error(err.message));
  }
});

// PUT /api/customers/:id
app.put('/api/customers/:id', authMiddleware, (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    const { name, phone, company, level, tags, next_follow_time } = req.body;

    const existing = storage.customers.getById(id);
    if (!existing) {
      return res.json(error('客户不存在'));
    }

    const updated = storage.customers.update(id, {
      name: name || null,
      phone,
      company: company || null,
      level: level || null,
      tags: tags || null,
      next_follow_time: next_follow_time || null,
    });

    return res.json(success(updated));
  } catch (err: any) {
    return res.status(500).json(error(err.message));
  }
});

// GET /api/customers/:id
app.get('/api/customers/:id', authMiddleware, (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    const customer = storage.customers.getById(id);

    if (!customer) {
      return res.json(error('客户不存在'));
    }

    const owner = storage.users.getById(customer.owner_id);
    const callRecords = storage.callRecords
      .filter(cr => cr.customer_id === id)
      .sort((a, b) => new Date(b.call_time).getTime() - new Date(a.call_time).getTime())
      .map(cr => {
        const user = storage.users.getById(cr.user_id);
        return { ...cr, user_name: user?.name || '未知' };
      });

    return res.json(success({ ...customer, owner_name: owner?.name || '未知', callRecords }));
  } catch (err: any) {
    return res.status(500).json(error(err.message));
  }
});

// POST /api/customers/:id/follow-ups
app.post('/api/customers/:id/follow-ups', authMiddleware, (req: AuthRequest, res: Response) => {
  try {
    const customerId = parseInt(req.params.id);
    const { content, level, next_follow_time } = req.body;

    if (!content) {
      return res.json(error('跟进内容不能为空'));
    }

    const customer = storage.customers.getById(customerId);
    if (!customer) {
      return res.json(error('客户不存在'));
    }

    const followUp = storage.followUps.insert({
      customer_id: customerId,
      user_id: req.user!.id,
      content,
      level: level || null,
      next_follow_time: next_follow_time || null,
      created_at: new Date().toISOString(),
    });

    storage.customers.update(customerId, {
      last_follow_time: new Date().toISOString(),
      next_follow_time: next_follow_time || null,
    });

    return res.json(success(followUp));
  } catch (err: any) {
    return res.status(500).json(error(err.message));
  }
});

// GET /api/customers/:id/follow-ups
app.get('/api/customers/:id/follow-ups', authMiddleware, (req: Request, res: Response) => {
  try {
    const customerId = parseInt(req.params.id);

    const followUps = storage.followUps
      .filter(f => f.customer_id === customerId)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .map(f => {
        const user = storage.users.getById(f.user_id);
        return { ...f, user_name: user?.name || '未知' };
      });

    return res.json(success(followUps));
  } catch (err: any) {
    return res.status(500).json(error(err.message));
  }
});

// ============================================================
// Call Record Routes
// ============================================================

// GET /api/calls
app.get('/api/calls', authMiddleware, (req: Request, res: Response) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 20;
    const offset = (page - 1) * pageSize;

    const allCalls = storage.callRecords.getAll()
      .sort((a, b) => new Date(b.call_time).getTime() - new Date(a.call_time).getTime());

    const total = allCalls.length;
    const calls = allCalls.slice(offset, offset + pageSize).map(cr => {
      const user = storage.users.getById(cr.user_id);
      const customer = storage.customers.getById(cr.customer_id);
      const task = storage.tasks.getById(cr.task_id);
      return {
        ...cr,
        user_name: user?.name || '未知',
        customer_name: customer?.name || null,
        task_name: task?.name || null,
      };
    });

    return res.json(success({ list: calls, total, page, pageSize }));
  } catch (err: any) {
    return res.status(500).json(error(err.message));
  }
});

// GET /api/calls/:id
app.get('/api/calls/:id', authMiddleware, (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    const call = storage.callRecords.getById(id);

    if (!call) {
      return res.json(error('通话记录不存在'));
    }

    const user = storage.users.getById(call.user_id);
    const customer = storage.customers.getById(call.customer_id);
    const task = storage.tasks.getById(call.task_id);

    return res.json(success({
      ...call,
      user_name: user?.name || '未知',
      customer_name: customer?.name || null,
      task_name: task?.name || null,
    }));
  } catch (err: any) {
    return res.status(500).json(error(err.message));
  }
});

// PUT /api/calls/:id/note
app.put('/api/calls/:id/note', authMiddleware, (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    const { note } = req.body;

    const existing = storage.callRecords.getById(id);
    if (!existing) {
      return res.json(error('通话记录不存在'));
    }

    const updated = storage.callRecords.update(id, { note });
    return res.json(success(updated));
  } catch (err: any) {
    return res.status(500).json(error(err.message));
  }
});

// ============================================================
// Statistics Routes
// ============================================================

// GET /api/statistics/dashboard
app.get('/api/statistics/dashboard', authMiddleware, (req: Request, res: Response) => {
  try {
    const today = new Date().toISOString().split('T')[0];

    const allCallRecords = storage.callRecords.getAll();
    const allCustomers = storage.customers.getAll();

    const todayCalls = allCallRecords.filter(cr => cr.call_time.startsWith(today)).length;
    const todayConnected = allCallRecords.filter(
      cr => cr.call_time.startsWith(today) && cr.status === 'connected'
    ).length;
    const connectRate = todayCalls > 0 ? Math.round((todayConnected / todayCalls) * 100) : 0;
    const intentionCount = allCallRecords.filter(
      cr => cr.call_time.startsWith(today) && cr.status === 'connected' && cr.note && cr.note !== ''
    ).length;
    const totalDuration = allCallRecords
      .filter(cr => cr.call_time.startsWith(today))
      .reduce((sum, cr) => sum + cr.duration, 0);
    const todayNewCustomers = allCustomers.filter(c => c.created_at.startsWith(today)).length;

    return res.json(
      success({
        todayCalls,
        todayConnected,
        connectRate,
        intentionCount,
        totalDuration,
        todayNewCustomers,
      })
    );
  } catch (err: any) {
    return res.status(500).json(error(err.message));
  }
});

// GET /api/statistics/personal
app.get('/api/statistics/personal', authMiddleware, (req: Request, res: Response) => {
  try {
    const userId = (req as AuthRequest).user!.id;
    const startDate = (req.query.startDate as string) || new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    const endDate = (req.query.endDate as string) || new Date().toISOString().split('T')[0];

    const allCallRecords = storage.callRecords.getAll();
    const allCustomers = storage.customers.getAll();

    const userCalls = allCallRecords.filter(
      cr => cr.user_id === userId && cr.call_time >= startDate && cr.call_time <= endDate
    );

    const totalCalls = userCalls.length;
    const connectedCalls = userCalls.filter(cr => cr.status === 'connected').length;
    const connectRate = totalCalls > 0 ? Math.round((connectedCalls / totalCalls) * 100) : 0;
    const totalDuration = userCalls.reduce((sum, cr) => sum + cr.duration, 0);
    const newCustomers = allCustomers.filter(
      c => c.owner_id === userId && c.created_at >= startDate && c.created_at <= endDate
    ).length;

    // Daily breakdown
    const dailyMap = new Map<string, { calls: number; connected: number; duration: number }>();
    for (const cr of userCalls) {
      const date = cr.call_time.split('T')[0];
      if (!dailyMap.has(date)) {
        dailyMap.set(date, { calls: 0, connected: 0, duration: 0 });
      }
      const day = dailyMap.get(date)!;
      day.calls++;
      if (cr.status === 'connected') day.connected++;
      day.duration += cr.duration;
    }

    const daily = Array.from(dailyMap.entries())
      .map(([date, data]) => ({ date, ...data }))
      .sort((a, b) => a.date.localeCompare(b.date));

    return res.json(
      success({
        totalCalls,
        connectedCalls,
        connectRate,
        totalDuration,
        newCustomers,
        daily,
      })
    );
  } catch (err: any) {
    return res.status(500).json(error(err.message));
  }
});

// ============================================================
// Phone Check Route
// ============================================================

// GET /api/phone-check?number=
app.get('/api/phone-check', authMiddleware, (req: Request, res: Response) => {
  try {
    const number = req.query.number as string;

    if (!number) {
      return res.json(error('手机号不能为空'));
    }

    // Mock phone number marking check
    const mockResults: Record<string, any> = {
      default: {
        number,
        marked: false,
        markType: null,
        markCount: 0,
        carrier: '中国移动',
        location: '北京',
      },
    };

    // Simulate some numbers being marked
    if (number.endsWith('0000')) {
      mockResults[number] = {
        number,
        marked: true,
        markType: '骚扰电话',
        markCount: 15,
        carrier: '中国联通',
        location: '上海',
      };
    }

    const result = mockResults[number] || mockResults.default;
    return res.json(success(result));
  } catch (err: any) {
    return res.status(500).json(error(err.message));
  }
});

// ============================================================
// Health Check
// ============================================================
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ code: 0, message: 'ok' });
});

// ============================================================
// 404 Handler
// ============================================================
app.use((_req: Request, res: Response) => {
  res.status(404).json(error('API not found'));
});

// ============================================================
// Error Handler
// ============================================================
app.use((err: Error, _req: Request, res: Response, _next: express.NextFunction) => {
  console.error('Server error:', err);
  res.status(500).json(error('Server internal error'));
});

// ============================================================
// Start Server
// ============================================================
const server = app.listen(PORT, () => {
  console.log(`CRM API Server running on port ${PORT}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM signal received');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT signal received');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

export default app;
