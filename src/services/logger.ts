// 统一日志系统：分级输出；开发环境写 console，生产环境仅保存最近记录（禁止 console，T2-22/T2-23）

export const LogLevel = {
    DEBUG: 0,
    INFO: 1,
    WARN: 2,
    ERROR: 3,
    NONE: 4
} as const;

export type LogLevelValue = (typeof LogLevel)[keyof typeof LogLevel];

const isDev = import.meta.env.DEV;
// 开发默认 DEBUG，生产默认 INFO
let currentLevel: LogLevelValue = isDev ? LogLevel.DEBUG : LogLevel.INFO;

// 环形缓冲：仅保留最近若干条日志，避免长期运行占用内存（T1-01）
const MAX_RECORDS = 100;
const records: string[] = [];

function formatArg(arg: unknown): string {
    if (typeof arg === 'string') return arg;
    if (arg instanceof Error) return arg.message;
    try {
        return JSON.stringify(arg);
    } catch {
        return String(arg);
    }
}

function write(level: LogLevelValue, label: string, message: string): void {
    if (level < currentLevel) return;
    const line = `[ArcadeNW][${label}] ${message}`;
    records.push(line);
    if (records.length > MAX_RECORDS) records.shift();
    // 生产环境禁止 console 输出
    if (!isDev || typeof console === 'undefined') return;
    if (level === LogLevel.ERROR) console.error(line);
    else if (level === LogLevel.WARN) console.warn(line);
    else if (level === LogLevel.INFO) console.info(line);
    else console.debug(line);
}

export const logger = {
    debug(message: string, ...args: unknown[]): void {
        write(LogLevel.DEBUG, 'DEBUG', [message, ...args.map(formatArg)].join(' '));
    },
    info(message: string, ...args: unknown[]): void {
        write(LogLevel.INFO, 'INFO', [message, ...args.map(formatArg)].join(' '));
    },
    warn(message: string, ...args: unknown[]): void {
        write(LogLevel.WARN, 'WARN', [message, ...args.map(formatArg)].join(' '));
    },
    error(message: string, ...args: unknown[]): void {
        write(LogLevel.ERROR, 'ERROR', [message, ...args.map(formatArg)].join(' '));
    },
    setLevel(level: LogLevelValue): void {
        currentLevel = level;
    },
    // 读取最近日志快照（诊断用）
    getRecentLogs(): string[] {
        return records.slice();
    }
};
