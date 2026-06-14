/**
 * Excel File Storage - 使用 Excel 文件存储数据
 * 数据存储在 api/data/ 目录下的 Excel 文件中
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import XLSX from 'xlsx';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, '..', 'data');

// 确保数据目录存在
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// 数据类型定义
export interface User {
  id: number;
  username: string;
  password: string;
  name: string;
  role: 'admin' | 'sales';
  phone: string;
  created_at: string;
}

export interface Task {
  id: number;
  name: string;
  description: string | null;
  strategy: string | null;
  status: 'pending' | 'running' | 'paused' | 'completed';
  total_numbers: number;
  completed_numbers: number;
  created_by: number;
  start_time: string | null;
  end_time: string | null;
  created_at: string;
}

export interface TaskNumber {
  id: number;
  task_id: number;
  phone_number: string;
  status: 'pending' | 'calling' | 'completed' | 'connected' | 'failed';
  customer_id: number | null;
  last_call_time: string | null;
  created_at: string;
}

export interface Customer {
  id: number;
  name: string | null;
  phone: string;
  company: string | null;
  level: string | null;
  tags: string | null;
  owner_id: number;
  last_follow_time: string | null;
  next_follow_time: string | null;
  created_at: string;
}

export interface CallRecord {
  id: number;
  task_id: number;
  user_id: number;
  customer_id: number;
  phone_number: string;
  status: 'connected' | 'no_answer' | 'busy' | 'invalid' | 'failed';
  duration: number;
  note: string | null;
  call_time: string;
}

export interface FollowUp {
  id: number;
  customer_id: number;
  user_id: number;
  content: string;
  level: string | null;
  next_follow_time: string | null;
  created_at: string;
}

// Excel 存储类
class ExcelStorage<T extends { id: number }> {
  private filePath: string;
  private data: T[] = [];
  private nextId: number = 1;

  constructor(filename: string, initialData: T[] = []) {
    this.filePath = path.join(DATA_DIR, filename);
    this.load(initialData);
  }

  private load(initialData: T[]) {
    try {
      if (fs.existsSync(this.filePath)) {
        const workbook = XLSX.readFile(this.filePath);
        const sheetName = workbook.SheetNames[0];
        if (sheetName) {
          const worksheet = workbook.Sheets[sheetName];
          const jsonData = XLSX.utils.sheet_to_json<T>(worksheet);
          this.data = jsonData;
          this.nextId = jsonData.length > 0 ? Math.max(...jsonData.map(d => d.id)) + 1 : 1;
        } else {
          this.data = initialData;
          this.nextId = 1;
        }
      } else {
        this.data = initialData;
        this.nextId = initialData.length > 0 ? Math.max(...initialData.map(d => d.id)) + 1 : 1;
        this.save();
      }
    } catch (e) {
      console.error(`Error loading ${this.filePath}:`, e);
      this.data = initialData;
      this.nextId = 1;
      this.save();
    }
  }

  private save() {
    try {
      const worksheet = XLSX.utils.json_to_sheet(this.data);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Sheet1');
      XLSX.writeFile(workbook, this.filePath);
    } catch (e) {
      console.error(`Error saving ${this.filePath}:`, e);
    }
  }

  getAll(): T[] {
    return [...this.data];
  }

  getById(id: number): T | undefined {
    return this.data.find(item => item.id === id);
  }

  find(predicate: (item: T) => boolean): T | undefined {
    return this.data.find(predicate);
  }

  filter(predicate: (item: T) => boolean): T[] {
    return this.data.filter(predicate);
  }

  insert(item: Omit<T, 'id'>): T {
    const newItem = { ...item, id: this.nextId++ } as T;
    this.data.push(newItem);
    this.save();
    return newItem;
  }

  update(id: number, updates: Partial<T>): T | undefined {
    const index = this.data.findIndex(item => item.id === id);
    if (index === -1) return undefined;
    this.data[index] = { ...this.data[index], ...updates };
    this.save();
    return this.data[index];
  }

  delete(id: number): boolean {
    const index = this.data.findIndex(item => item.id === id);
    if (index === -1) return false;
    this.data.splice(index, 1);
    this.save();
    return true;
  }

  count(predicate?: (item: T) => boolean): number {
    if (predicate) {
      return this.data.filter(predicate).length;
    }
    return this.data.length;
  }
}

// 初始化默认数据
import bcrypt from 'bcryptjs';

const defaultUsers: User[] = [
  {
    id: 1,
    username: 'admin',
    password: bcrypt.hashSync('admin123', 10),
    name: '管理员',
    role: 'admin',
    phone: '13800138000',
    created_at: new Date().toISOString(),
  },
  {
    id: 2,
    username: 'sales1',
    password: bcrypt.hashSync('sales123', 10),
    name: '张三',
    role: 'sales',
    phone: '13800138001',
    created_at: new Date().toISOString(),
  },
];

// 创建存储实例
export const users = new ExcelStorage<User>('users.xlsx', defaultUsers);
export const tasks = new ExcelStorage<Task>('tasks.xlsx');
export const taskNumbers = new ExcelStorage<TaskNumber>('task_numbers.xlsx');
export const customers = new ExcelStorage<Customer>('customers.xlsx');
export const callRecords = new ExcelStorage<CallRecord>('call_records.xlsx');
export const followUps = new ExcelStorage<FollowUp>('follow_ups.xlsx');

// 导出便捷方法
export const storage = {
  users,
  tasks,
  taskNumbers,
  customers,
  callRecords,
  followUps,
};

export default storage;
