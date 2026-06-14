import Database from 'better-sqlite3';
import { readFileSync } from 'fs';
import { join } from 'path';
import bcrypt from 'bcryptjs';

const DB_PATH = join(process.cwd(), 'crm.db');

// Initialize database
const db = new Database(DB_PATH);

// Enable foreign keys
db.pragma('foreign_keys = ON');

// Initialize schema
const initSQL = readFileSync(join(process.cwd(), 'migrations', 'init.sql'), 'utf-8');
db.exec(initSQL);

// Seed default data if users table is empty
const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };

if (userCount.count === 0) {
  const insertUser = db.prepare(`
    INSERT INTO users (username, password, name, role, phone)
    VALUES (?, ?, ?, ?, ?)
  `);

  const insertTask = db.prepare(`
    INSERT INTO tasks (name, description, status, strategy, total_numbers, created_by)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const insertTaskNumber = db.prepare(`
    INSERT INTO task_numbers (task_id, phone_number, status)
    VALUES (?, ?, ?)
  `);

  const insertCustomer = db.prepare(`
    INSERT INTO customers (name, phone, company, level, tags, owner_id)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const insertCallRecord = db.prepare(`
    INSERT INTO call_records (task_id, user_id, customer_id, phone_number, status, duration, note)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const insertFollowUp = db.prepare(`
    INSERT INTO follow_ups (customer_id, user_id, content, level, next_follow_time)
    VALUES (?, ?, ?, ?, ?)
  `);

  // Hash passwords
  const adminPassword = bcrypt.hashSync('admin123', 10);
  const salesPassword = bcrypt.hashSync('sales123', 10);

  // Insert users
  const adminResult = insertUser.run('admin', adminPassword, '系统管理员', 'admin', '13800000000');
  const adminId = adminResult.lastInsertRowid as number;

  const sales1Result = insertUser.run('sales1', salesPassword, '张三', 'sales', '13800000001');
  const sales1Id = sales1Result.lastInsertRowid as number;

  const sales2Result = insertUser.run('sales2', salesPassword, '李四', 'sales', '13800000002');
  const sales2Id = sales2Result.lastInsertRowid as number;

  // Insert tasks
  const task1Result = insertTask.run(
    '新客户开发任务',
    '针对新注册客户进行首次联系',
    'pending',
    '按注册时间排序',
    5,
    adminId
  );
  const task1Id = task1Result.lastInsertRowid as number;

  const task2Result = insertTask.run(
    '产品升级通知',
    '通知老客户产品升级信息',
    'running',
    '按客户等级排序',
    3,
    sales1Id
  );
  const task2Id = task2Result.lastInsertRowid as number;

  const task3Result = insertTask.run(
    '续费提醒',
    '提醒即将到期的客户续费',
    'completed',
    '按到期时间排序',
    2,
    sales2Id
  );
  const task3Id = task3Result.lastInsertRowid as number;

  // Insert task numbers
  const task1Numbers = ['13900001001', '13900001002', '13900001003', '13900001004', '13900001005'];
  for (const num of task1Numbers) {
    insertTaskNumber.run(task1Id, num, 'pending');
  }

  const task2Numbers = ['13900002001', '13900002002', '13900002003'];
  for (const num of task2Numbers) {
    insertTaskNumber.run(task2Id, num, 'calling');
  }

  const task3Numbers = ['13900003001', '13900003002'];
  for (const num of task3Numbers) {
    insertTaskNumber.run(task3Id, num, 'completed');
  }

  // Insert customers
  const customers = [
    ['王总', '13900001001', '科技有限公司', 'A', '重点客户', sales1Id],
    ['李经理', '13900001002', '贸易公司', 'B', '潜在客户', sales1Id],
    ['张主管', '13900001003', '制造企业', 'A', 'VIP', sales2Id],
    ['刘主任', '13900001004', '教育机构', 'C', '新客户', sales2Id],
    ['陈总', '13900001005', '咨询公司', 'B', '重点跟进', sales1Id],
    ['杨经理', '13900002001', '科技公司', 'A', '老客户', sales1Id],
    ['赵主管', '13900002002', '金融公司', 'B', '续费客户', sales2Id],
    ['黄总', '13900002003', '零售企业', 'C', '待开发', sales2Id],
    ['周经理', '13900003001', '服务公司', 'A', '长期合作', sales1Id],
    ['吴主任', '13900003002', '医疗公司', 'B', '重点客户', sales2Id],
  ];

  const customerIds: number[] = [];
  for (const [name, phone, company, level, tags, ownerId] of customers) {
    const result = insertCustomer.run(name, phone, company, level, tags, ownerId);
    customerIds.push(result.lastInsertRowid as number);
  }

  // Insert call records
  const callStatuses = ['connected', 'no_answer', 'busy', 'rejected', 'invalid'];
  for (let i = 0; i < 20; i++) {
    const userId = i % 2 === 0 ? sales1Id : sales2Id;
    const customerId = customerIds[i % customerIds.length];
    const taskId = i < 8 ? task1Id : i < 14 ? task2Id : task3Id;
    const status = callStatuses[i % callStatuses.length];
    const duration = status === 'connected' ? Math.floor(Math.random() * 300) + 30 : 0;
    const note = status === 'connected' ? '客户有意向，需要跟进' : null;

    insertCallRecord.run(taskId, userId, customerId, `1390000${1000 + i}`, status, duration, note);
  }

  // Insert follow-ups
  const followUpContents = [
    '初次联系，客户表示感兴趣',
    '发送产品资料，等待反馈',
    '电话沟通，约定下周演示',
    '演示完成，客户需要内部讨论',
    '跟进讨论结果，准备报价',
  ];

  for (let i = 0; i < 15; i++) {
    const customerId = customerIds[i % customerIds.length];
    const userId = i % 2 === 0 ? sales1Id : sales2Id;
    const content = followUpContents[i % followUpContents.length];
    const level = ['A', 'B', 'C'][i % 3];
    const nextFollowTime = new Date(Date.now() + (i + 1) * 24 * 60 * 60 * 1000).toISOString();

    insertFollowUp.run(customerId, userId, content, level, nextFollowTime);
  }

  console.log('Database seeded with demo data');
}

export default db;
