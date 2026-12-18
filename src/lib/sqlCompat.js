// MySQL 语句兼容改写：执行服务只提供 SQLite 引擎，
// 这里把常见的 MySQL 专有写法改写成等价的 SQLite 语句，其余内容原样保留。

const SHOW_TABLES =
  "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%';";

export function mysqlToSqlite(sql) {
  return String(sql ?? '')
    .replace(/^[ \t]*SHOW\s+TABLES[ \t]*;?[ \t]*$/gim, SHOW_TABLES)
    .replace(/^[ \t]*(?:DESCRIBE|DESC)\s+`?(\w+)`?[ \t]*;?[ \t]*$/gim, 'PRAGMA table_info(`$1`);')
    .replace(/\bINSERT\s+IGNORE\s+INTO\b/gi, 'INSERT OR IGNORE INTO')
    // 自增主键：INT AUTO_INCREMENT PRIMARY KEY → INTEGER PRIMARY KEY AUTOINCREMENT
    .replace(
      /`?(\w+)`?[ \t]+(?:BIG|SMALL|TINY)?INT(?:EGER)?(?:\(\d+\))?[ \t]+(?:NOT[ \t]+NULL[ \t]+)?AUTO_INCREMENT(?:[ \t]+PRIMARY[ \t]+KEY)?/gi,
      '`$1` INTEGER PRIMARY KEY AUTOINCREMENT'
    )
    .replace(/\bAUTO_INCREMENT\b/gi, 'AUTOINCREMENT')
    // 表选项
    .replace(/[ \t]+ENGINE[ \t]*=[ \t]*\w+/gi, '')
    .replace(/[ \t]+(?:DEFAULT[ \t]+)?(?:CHARSET|CHARACTER[ \t]+SET)[ \t]*=[ \t]*\w+/gi, '')
    .replace(/[ \t]+COLLATE[ \t]*=[ \t]*\w+/gi, '')
    .replace(/[ \t]+AUTO_INCREMENT[ \t]*=[ \t]*\d+/gi, '')
    .replace(/\bUNSIGNED\b/gi, '')
    // 常用函数
    .replace(/\bNOW[ \t]*\([ \t]*\)/gi, "datetime('now')")
    .replace(/\bCURDATE[ \t]*\([ \t]*\)/gi, "date('now')")
    .replace(/\bVERSION[ \t]*\([ \t]*\)/gi, 'sqlite_version()')
    // LIMIT offset, count → LIMIT count OFFSET offset
    .replace(/\bLIMIT[ \t]+(\d+)[ \t]*,[ \t]*(\d+)/gi, 'LIMIT $2 OFFSET $1');
}
