# 电销CRM系统技术架构文档（移动端）

## 1. 架构设计

```mermaid
flowchart TB
    subgraph Frontend["前端层（移动端H5）"]
        A["Vue 3 应用"]
        B["Vant 4 移动端UI"]
        C["Pinia 状态管理"]
        D["Vue Router"]
    end
    
    subgraph Backend["后端层"]
        E["Express API 服务"]
        F["JWT 认证中间件"]
        G["业务逻辑层"]
    end
    
    subgraph Data["数据层"]
        H["SQLite 数据库"]
        I["文件存储"]
    end
    
    subgraph External["外部服务"]
        J["第三方呼叫中心API"]
    end
    
    A --> E
    E --> G
    G --> H
    G --> I
    E --> J
```

## 2. 技术说明

- **前端框架**：Vue 3 + Composition API
- **UI组件库**：Vant 4（移动端组件库，专为手机H5设计）
- **状态管理**：Pinia
- **路由管理**：Vue Router 4
- **HTTP请求**：Axios
- **图表库**：ECharts（移动端适配）
- **构建工具**：Vite
- **视口适配**：viewport meta + rem/vw 自适应方案
- **后端框架**：Express 4
- **数据库**：SQLite（轻量级，便于部署）
- **认证方式**：JWT Token
- **文件上传**：Multer
- **第三方集成**：预留呼叫中心API接口

## 3. 路由定义

| 路由 | 用途 |
|------|------|
| /login | 登录页面 |
| / | 工作台首页（底部Tab: 工作台） |
| /tasks | 外呼任务列表（底部Tab: 任务） |
| /tasks/create | 新建外呼任务 |
| /tasks/:id/execute | 任务执行（拨号界面） |
| /customers | 客户列表（底部Tab: 客户） |
| /customers/:id | 客户详情 |
| /calls | 通话记录列表（底部Tab: 通话） |
| /calls/:id | 通话详情 |
| /profile | 我的（底部Tab: 我的） |
| /profile/stats | 个人统计 |
| /profile/settings | 系统设置 |
| /profile/team | 团队管理 |

## 4. API定义

### 4.1 认证相关

```typescript
// 登录
POST /api/auth/login
Request: { username: string; password: string }
Response: { token: string; user: UserInfo }

// 获取当前用户
GET /api/auth/me
Response: { id: number; username: string; role: string; name: string }
```

### 4.2 外呼任务

```typescript
// 任务列表
GET /api/tasks?page=1&pageSize=10&status=pending
Response: { list: Task[]; total: number }

// 创建任务
POST /api/tasks
Request: { 
  name: string; 
  description?: string;
  strategy: {
    callTime: string[];
    maxRetry: number;
    interval: number;
  }
}
Response: { id: number; ...taskData }

// 导入号码（文件上传）
POST /api/tasks/:id/numbers
Request: FormData { file: File }
Response: { imported: number; failed: number; errors: string[] }

// 手动添加号码
POST /api/tasks/:id/numbers/manual
Request: { numbers: string[] }
Response: { imported: number }

// 启动任务
POST /api/tasks/:id/start
Response: { success: boolean }

// 暂停任务
POST /api/tasks/:id/pause
Response: { success: boolean }

// 获取任务详情
GET /api/tasks/:id
Response: TaskDetail

// 获取当前拨打号码（任务执行中）
GET /api/tasks/:id/current
Response: { taskNumber: TaskNumber; customer?: Customer }

// 提交通话结果
POST /api/tasks/:id/result
Request: {
  taskNumberId: number;
  status: string;
  duration: number;
  level?: string;
  note?: string;
  nextFollowTime?: string;
}
Response: { success: boolean }
```

### 4.3 客户管理

```typescript
// 客户列表
GET /api/customers?page=1&pageSize=20&keyword=&level=
Response: { list: Customer[]; total: number }

// 创建客户
POST /api/customers
Request: {
  name: string;
  phone: string;
  company?: string;
  level?: string;
  tags?: string[];
}
Response: Customer

// 更新客户
PUT /api/customers/:id
Request: Partial<Customer>
Response: Customer

// 添加跟进记录
POST /api/customers/:id/follow-ups
Request: {
  content: string;
  nextFollowTime?: string;
  level?: string;
}
Response: FollowUp

// 获取客户跟进记录
GET /api/customers/:id/follow-ups
Response: FollowUp[]
```

### 4.4 通话记录

```typescript
// 通话记录列表
GET /api/calls?page=1&pageSize=20&startTime=&endTime=
Response: { list: CallRecord[]; total: number }

// 通话详情
GET /api/calls/:id
Response: CallRecordDetail

// 更新通话备注
PUT /api/calls/:id/note
Request: { note: string }
Response: { success: boolean }
```

### 4.5 数据统计

```typescript
// 工作台概览
GET /api/statistics/dashboard
Response: {
  todayCalls: number;
  todayConnected: number;
  connectRate: number;
  intentionCount: number;
  totalDuration: number;
  todayNewCustomers: number;
}

// 个人统计
GET /api/statistics/personal?startDate=&endDate=
Response: {
  totalCalls: number;
  connectedCalls: number;
  totalDuration: number;
  avgDuration: number;
  intentionRate: number;
  dailyStats: DailyStat[];
}

// 团队统计（管理员）
GET /api/statistics/team?startDate=&endDate=
Response: {
  teamTotal: number;
  memberStats: MemberStat[];
  trendData: TrendData[];
}
```

### 4.6 号码标记查询

```typescript
// 查询号码标记
GET /api/phone-check?number=13800138000
Response: { number: string; marked: boolean; markType?: string; markCount?: number }
```

## 5. 服务器架构图

```mermaid
flowchart LR
    A["Controller 控制器"] --> B["Service 服务层"]
    B --> C["Repository 数据层"]
    C --> D["Database 数据库"]
    B --> E["External API 外部接口"]
```

## 6. 数据模型

### 6.1 数据模型定义

```mermaid
erDiagram
    USER ||--o{ TASK : creates
    USER ||--o{ CALL_RECORD : makes
    USER ||--o{ CUSTOMER : owns
    TASK ||--o{ TASK_NUMBER : contains
    TASK_NUMBER ||--o| CUSTOMER : links
    TASK ||--o{ CALL_RECORD : generates
    CUSTOMER ||--o{ FOLLOW_UP : has
    CUSTOMER ||--o{ CALL_RECORD : has
    
    USER {
        int id PK
        string username
        string password
        string name
        string role
        string phone
        datetime createdAt
    }
    
    TASK {
        int id PK
        string name
        string description
        string status
        json strategy
        int createdBy
        datetime startTime
        datetime endTime
        datetime createdAt
    }
    
    TASK_NUMBER {
        int id PK
        int taskId FK
        string phoneNumber
        string status
        int retryCount
        datetime lastCallTime
    }
    
    CUSTOMER {
        int id PK
        string name
        string phone
        string company
        string level
        json tags
        int ownerId
        datetime lastFollowTime
        datetime nextFollowTime
        datetime createdAt
    }
    
    CALL_RECORD {
        int id PK
        int taskId FK
        int userId FK
        int customerId FK
        string phoneNumber
        string status
        int duration
        string recordingUrl
        string note
        datetime callTime
    }
    
    FOLLOW_UP {
        int id PK
        int customerId FK
        int userId FK
        string content
        string level
        datetime nextFollowTime
        datetime createdAt
    }
```

### 6.2 数据定义语言

```sql
-- 用户表
CREATE TABLE users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username VARCHAR(50) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    name VARCHAR(50) NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'sales',
    phone VARCHAR(20),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 外呼任务表
CREATE TABLE tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    strategy TEXT,
    created_by INTEGER NOT NULL,
    start_time DATETIME,
    end_time DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(id)
);

-- 任务号码表
CREATE TABLE task_numbers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id INTEGER NOT NULL,
    phone_number VARCHAR(20) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    retry_count INTEGER DEFAULT 0,
    last_call_time DATETIME,
    customer_id INTEGER,
    FOREIGN KEY (task_id) REFERENCES tasks(id),
    FOREIGN KEY (customer_id) REFERENCES customers(id)
);

-- 客户表
CREATE TABLE customers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name VARCHAR(50),
    phone VARCHAR(20) NOT NULL,
    company VARCHAR(100),
    level VARCHAR(10),
    tags TEXT,
    owner_id INTEGER,
    last_follow_time DATETIME,
    next_follow_time DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (owner_id) REFERENCES users(id)
);

-- 通话记录表
CREATE TABLE call_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id INTEGER,
    user_id INTEGER NOT NULL,
    customer_id INTEGER,
    phone_number VARCHAR(20) NOT NULL,
    status VARCHAR(20) NOT NULL,
    duration INTEGER DEFAULT 0,
    recording_url VARCHAR(255),
    note TEXT,
    call_time DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (task_id) REFERENCES tasks(id),
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (customer_id) REFERENCES customers(id)
);

-- 跟进记录表
CREATE TABLE follow_ups (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    content TEXT NOT NULL,
    level VARCHAR(10),
    next_follow_time DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (customer_id) REFERENCES customers(id),
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- 初始管理员账号 (密码: admin123)
INSERT INTO users (username, password, name, role, phone) 
VALUES ('admin', '$2b$10$example_hash', '系统管理员', 'admin', '13800000000');
```

## 7. 移动端适配方案

- **视口设置**：`<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">`
- **布局方案**：使用vw/vh + flex布局，适配不同屏幕尺寸
- **安全区域**：适配iPhone底部安全区（safe-area-inset）
- **底部Tab**：固定底部导航栏，适配安全区域
- **触摸优化**：按钮最小点击区域44x44px，禁用双击缩放
- **离线缓存**：PWA支持，可添加到手机主屏幕

## 8. 第三方呼叫中心API集成

系统预留标准化的呼叫中心API接口，支持对接主流外呼服务商：

```typescript
interface CallCenterService {
  makeCall(options: {
    callerNumber: string;
    calleeNumber: string;
    callbackUrl: string;
  }): Promise<{ callId: string; success: boolean }>;
  
  hangup(callId: string): Promise<{ success: boolean }>;
  
  getCallStatus(callId: string): Promise<{
    status: 'ringing' | 'connected' | 'ended' | 'failed';
    duration?: number;
  }>;
  
  getRecording(callId: string): Promise<{ url: string }>;
}
```

实际部署时，根据选定的服务商（如阿里云语音服务、腾讯云呼叫中心等）实现该接口。
