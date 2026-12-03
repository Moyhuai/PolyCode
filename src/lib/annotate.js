// 本地代码结构分析：根据函数、类、循环、条件等结构自动生成中文注释
// 纯前端规则引擎，不依赖任何模型接口或密钥，也不会把代码上传到网络

const LINE_COMMENT = {
  javascript: '//',
  typescript: '//',
  c: '//',
  cpp: '//',
  java: '//',
  csharp: '//',
  kotlin: '//',
  scala: '//',
  dart: '//',
  swift: '//',
  rust: '//',
  go: '//',
  groovy: '//',
  php: '//',
  d: '//',
  pascal: '//',
  python: '#',
  ruby: '#',
  perl: '#',
  bash: '#',
  r: '#',
  elixir: '#',
  octave: '#',
  lua: '--',
  sql: '--',
  haskell: '--',
  fsharp: '//',
  erlang: '%',
  prolog: '%',
  lisp: ';',
  clojure: ';',
  fortran: '!',
};

// 采用块注释的语言
const BLOCK_COMMENT = {
  ocaml: ['(*', '*)'],
};

// 函数注释风格：block 为 /** */，slash 为 ///，ocaml 为 (* *)，其余使用行注释
const DOC_STYLE = {
  javascript: 'block',
  typescript: 'block',
  php: 'block',
  java: 'block',
  kotlin: 'block',
  scala: 'block',
  dart: 'block',
  d: 'block',
  c: 'block',
  cpp: 'block',
  groovy: 'block',
  csharp: 'slash',
  rust: 'slash',
  swift: 'slash',
  fsharp: 'slash',
  ocaml: 'ocaml',
};

const C_STYLE = new Set([
  'c',
  'cpp',
  'java',
  'csharp',
  'dart',
  'd',
  'groovy',
  'javascript',
  'typescript',
]);

const C_STATEMENT =
  /^(?:if|for|while|switch|catch|return|throw|new|delete|sizeof|case|else|do|try|typedef|namespace|class|struct|enum|interface|record|import|package|using|template|operator|friend|static_assert|assert|await|awaiting)\b/;

const RESERVED_CALLS = new Set([
  'if',
  'for',
  'while',
  'switch',
  'catch',
  'function',
  'with',
  'return',
  'do',
]);

const NAME_HINTS = [
  [/^(main|entry)$/i, '作为程序入口'],
  [/^init/i, '初始化相关状态'],
  [/^(get|fetch|load|read|query|find|search|lookup)/i, '获取所需数据'],
  [/^(set|update|save|write|store|put|insert)/i, '写入或更新数据'],
  [/^(is|has|can|should|check|validate|verify)/i, '进行条件判断或校验'],
  [/^(calc|compute|sum|count|average|mean)/i, '完成数值计算'],
  [/^(print|log|show|display|render|draw)/i, '输出或展示结果'],
  [/^(handle|process|run|execute|start)/i, '处理业务流程'],
  [/^(create|build|make|generate|new)/i, '创建所需的对象或数据'],
  [/^(delete|remove|clear|destroy)/i, '删除或清理数据'],
  [/^(sort|order)/i, '对数据排序'],
  [/^(filter|select)/i, '按条件筛选数据'],
  [/^(parse|decode|encode|format|convert|transform)/i, '解析或转换数据'],
  [/^(connect|open|close|disconnect)/i, '管理连接与资源'],
  [/^(send|request|post|upload|submit)/i, '发送请求或数据'],
  [/^(receive|download|accept)/i, '接收外部数据'],
];

function indentOf(line) {
  return (line.match(/^\s*/) || [''])[0];
}

function short(value, max = 40) {
  const text = String(value || '')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function conditionShort(value, max = 40) {
  return short(
    String(value || '')
      .replace(/[;:]+\s*$/, '')
      .trim(),
    max
  );
}

function naturalize(text) {
  return String(text)
    .replace(/遍历「(.+?)」中的每个元素/g, '逐个遍历 $1 中的元素')
    .replace(/遍历「(.+?)」并逐个处理/g, '逐个处理 $1 中的元素')
    .replace(/遍历「(.+?)」并生成新的结果/g, '遍历 $1 并生成新的结果')
    .replace(/如果「(.+?)」，执行以下逻辑/g, '当 $1 成立时，执行下面的代码')
    .replace(/否则如果「(.+?)」，继续判断/g, '否则如果 $1 成立，则继续判断')
    .replace(/当条件「(.+?)」成立时重复执行/g, '当 $1 成立时重复执行')
    .replace(/匹配「(.+?)」并进入对应分支/g, '根据 $1 的值进入对应分支')
    .replace(/依次循环取值「(.+?)」/g, '依次取出 $1 中的值进行循环')
    .replace(/从「(.+?)」循环到「(.+?)」/g, '从 $1 循环到 $2')
    .replace(/按范围循环：/g, '按范围 ')
    .replace(/根据「(.+?)」进行分支选择/g, '根据 $1 进行分支选择')
    .replace(/根据「(.+?)」匹配不同分支/g, '根据 $1 匹配不同分支');
}

function splitLines(code) {
  const newline = code.includes('\r\n') ? '\r\n' : '\n';
  return { lines: code.split(/\r?\n/), newline };
}

function nameHint(name) {
  for (const [pattern, hint] of NAME_HINTS) {
    if (pattern.test(name)) return hint;
  }
  return '';
}

function splitParams(raw) {
  const parts = [];
  let current = '';
  let depth = 0;
  let quote = '';

  for (const char of String(raw || '')) {
    if (quote) {
      current += char;
      if (char === quote) quote = '';
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      current += char;
      continue;
    }
    if ('([{<'.includes(char)) depth += 1;
    if (')]}>'.includes(char)) depth = Math.max(0, depth - 1);
    if (char === ',' && depth === 0) {
      parts.push(current);
      current = '';
      continue;
    }
    current += char;
  }

  if (current.trim()) parts.push(current);
  return parts.map((part) => part.trim()).filter(Boolean);
}

function cleanParamType(value) {
  return String(value || '')
    .replace(/\s*\*\s*/g, '*')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[;,]+$/, '');
}

function parseParam(raw, id) {
  let text = String(raw || '').trim();
  if (!text || text === '...' || text === 'void') return null;

  text = text.split('=')[0].trim();
  if (id === 'kotlin') text = text.replace(/^(?:val|var)\s+/, '');
  if (id === 'swift') text = text.replace(/^_\s+/, '');
  if (id === 'csharp') text = text.replace(/^(?:this|params|ref|out|in)\s+/, '');
  if (/^&?\s*(?:mut\s+)?self$/.test(text)) return { name: 'self', type: '' };

  let match = text.match(/^\*{1,2}([A-Za-z_$][\w$]*)$/);
  if (match) return { name: match[1], type: '' };

  match = text.match(/^(?:\.\.\.)?([A-Za-z_$][\w$]*)\??\s*:\s*(.+)$/);
  if (match) return { name: match[1], type: cleanParamType(match[2]) };

  match = text.match(/^\??([A-Za-z_\\][\w\\|?]*)\s+\$([A-Za-z_]\w*)$/);
  if (match) return { name: match[2], type: cleanParamType(match[1]) };

  match = text.match(/^\$([A-Za-z_]\w*)$/);
  if (match) return { name: match[1], type: '' };

  if (id === 'go') {
    match = text.match(/^([A-Za-z_]\w*)\s+(.+)$/);
    if (match) return { name: match[1], type: cleanParamType(match[2]) };
    return { name: text, type: '' };
  }

  const cleaned = text
    .replace(/\b(?:const|volatile|final|var|val|let|mut|readonly|static|required|optional)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  match = cleaned.match(/^(.*?)([A-Za-z_$][\w$]*)\s*(\[\s*\])?$/);
  if (match) {
    const suffix = match[3] ? '[]' : '';
    return { name: match[2], type: cleanParamType(`${match[1] || ''}${suffix}`) };
  }

  return { name: text, type: '' };
}

function parseParams(raw, id) {
  const text = String(raw || '').trim();
  if (!text || text === 'void' || text === '()') return [];

  if (id === 'haskell') {
    return text
      .split(/\s+/)
      .filter(Boolean)
      .map((name) => ({ name, type: '' }));
  }

  if (id === 'fsharp' || id === 'ocaml') {
    const groups = Array.from(text.matchAll(/\(([^)]*)\)/g))
      .map((item) => item[1].trim())
      .filter(Boolean);
    const items = groups.length > 0 ? groups : text.split(/\s+/);
    return items
      .map((item) => {
        const [name, type] = item.split(/\s*:\s*/);
        return { name: (name || '').trim(), type: cleanParamType(type) };
      })
      .filter((item) => item.name);
  }

  if (id === 'pascal') {
    return text
      .split(';')
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => parseParam(part, id))
      .filter(Boolean);
  }

  return splitParams(text)
    .map((part) => parseParam(part, id))
    .filter(Boolean);
}

function findClosingParen(text, start) {
  let depth = 0;
  for (let index = start; index < text.length; index += 1) {
    if (text[index] === '(') depth += 1;
    else if (text[index] === ')') {
      depth -= 1;
      if (depth === 0) return index;
    }
  }
  return -1;
}

function cleanReturnType(value) {
  return String(value || '')
    .replace(/[;:{=]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const PREFIX_TYPE_LANGS = new Set([
  'c',
  'cpp',
  'java',
  'csharp',
  'dart',
  'd',
  'groovy',
  'javascript',
  'typescript',
  'php',
  'kotlin',
  'swift',
  'scala',
  'pascal',
  'octave',
]);

function extractReturnType(id, text, name) {
  const nameIndex = text.indexOf(name);
  if (nameIndex < 0) return '';
  const open = text.indexOf('(', nameIndex);
  if (open < 0) return '';
  const close = findClosingParen(text, open);
  const suffix = close >= 0 ? text.slice(close + 1) : '';
  const prefix = text.slice(0, nameIndex);

  const arrow = suffix.match(/^\s*->\s*([^{=;]+)/);
  if (arrow) return cleanReturnType(arrow[1]);

  const colon = suffix.match(/^\s*:\s*([^{=;]+)/);
  if (colon) return cleanReturnType(colon[1]);

  if (id === 'go') {
    const goReturn = suffix.match(/^\s*([^{]+?)\s*\{/);
    if (goReturn) return cleanReturnType(goReturn[1]);
  }

  if (PREFIX_TYPE_LANGS.has(id)) {
    let cleaned = prefix
      .replace(/@\w+/g, ' ')
      .replace(
        /\b(?:export|default|declare|public|private|protected|internal|static|final|abstract|sealed|open|override|synchronized|native|async|inline|virtual|constexpr|const|let|var|new|return|class|extern|unsafe|explicit|readonly|partial|data|operator|suspend|tailrec|infix|external|mutating|convenience|required|fun|func|def|function|procedure|subroutine|program)\b/g,
        ' '
      )
      .replace(/\s+/g, ' ')
      .trim();
    cleaned = cleaned.replace(/[A-Za-z_]\w*\s*::\s*$/, '').trim();
    if (id === 'octave') {
      const octave = cleaned.match(/([A-Za-z_]\w*)\s*=/);
      return octave ? octave[1] : '';
    }
    return cleanReturnType(cleaned);
  }

  return '';
}

const IMPLICIT_RETURN = new Set([
  'ruby',
  'r',
  'haskell',
  'fsharp',
  'ocaml',
  'elixir',
  'lisp',
  'clojure',
  'scala',
  'rust',
  'swift',
  'kotlin',
]);

const EQUALS_RETURN = new Set(['haskell', 'fsharp', 'ocaml', 'kotlin', 'scala', 'elixir']);

function bodyLines(lines, index) {
  const baseIndent = indentOf(lines[index]).length;
  const result = [];

  for (let cursor = index + 1; cursor < lines.length; cursor += 1) {
    const line = lines[cursor];
    const text = line.trim();
    if (!text) continue;
    if (indentOf(line).length <= baseIndent) break;
    if (/^(?:\/\/|#|--|\*|%|!|;|\/\*)/.test(text)) continue;
    result.push({ text, line });
  }

  return result;
}

function collectReturns(lines, index, id) {
  const first = lines[index].trim();
  const results = [];

  const arrow = first.match(/=>\s*(.+?)\s*;?\s*$/);
  if (arrow && !arrow[1].trim().startsWith('{')) results.push(arrow[1].trim());

  const inlineReturn = first.match(/\breturn\b\s*(.+?)\s*;?\s*$/);
  if (inlineReturn) results.push(inlineReturn[1].trim());

  if (EQUALS_RETURN.has(id)) {
    const equals = first.match(/=(?![=>])\s*(.+?)\s*;?\s*$/);
    if (equals && !equals[1].trim().startsWith('{')) results.push(equals[1].trim());
  }

  for (const item of bodyLines(lines, index)) {
    const match = item.text.match(/\breturn\b\s*(.*?)\s*;?\s*$/);
    if (match) results.push(match[1].trim() || '无');
  }

  return Array.from(new Set(results)).slice(0, 2);
}

function lastBodyExpression(lines, index) {
  const body = bodyLines(lines, index);
  if (body.length === 0) return '';
  return body[body.length - 1].text.replace(/[;,]+$/, '').trim();
}

function collectPerlParams(lines, index) {
  for (const item of bodyLines(lines, index)) {
    const unpack = item.text.match(/my\s*\(([^)]*)\)\s*=\s*@_/);
    if (unpack) {
      return unpack[1]
        .split(',')
        .map((name) => name.trim().replace(/^\$/, ''))
        .filter(Boolean)
        .map((name) => ({ name, type: '' }));
    }
    const shift = item.text.match(/my\s+\$(\w+)\s*=\s*shift/);
    if (shift) return [{ name: shift[1], type: '' }];
  }
  return [];
}

function makeFunction(id, text, name, paramsRaw, options = {}) {
  const { isConstructor = false, kind = '函数' } = options;
  return {
    type: 'function',
    name,
    isConstructor,
    kind,
    isMain: /^main$/i.test(name),
    params: parseParams(paramsRaw, id),
    returnType: cleanReturnType(extractReturnType(id, text, name)),
  };
}

function returnDescription(spec) {
  if (spec.returnType) {
    return /^(void|unit|never|nil)$/i.test(spec.returnType)
      ? '无'
      : `${spec.returnType} 类型的结果`;
  }
  if (spec.inferredReturns && spec.inferredReturns.length > 0) {
    const values = spec.inferredReturns.map((value) =>
      value === '无' ? '无' : `${short(value, 20)} 的计算结果`
    );
    return values.join('，或');
  }
  if (spec.isMain || spec.isConstructor) return '无';
  return '';
}

function functionSentence(spec) {
  if (spec.isConstructor) {
    const params = spec.params.length
      ? `使用传入的 ${spec.params.map((item) => item.name).join('、')} 初始化对象属性`
      : '初始化对象属性';
    return `构造函数 ${spec.name}，${params}`;
  }

  if (spec.isMain) {
    return spec.params.length > 0
      ? `程序入口，接收 ${spec.params.map((item) => item.name).join('、')} 并启动主流程`
      : '程序入口，启动并执行主流程';
  }

  const hint = nameHint(spec.name);
  let sentence = hint
    ? `定义 ${spec.name} ${spec.kind === '函数' ? '函数' : spec.kind}，用于${hint}`
    : `定义 ${spec.name} ${spec.kind === '函数' ? '函数' : spec.kind}`;

  if (spec.params.length > 0) {
    const params = spec.params
      .map((item) => (item.type ? `${item.name}（${item.type}）` : item.name))
      .join('、');
    sentence += `，接收参数 ${params}`;
  } else {
    sentence += '，不接收参数';
  }

  const returns = returnDescription(spec);
  if (returns === '无') {
    sentence += '，不返回结果';
  } else if (returns) {
    sentence += `，返回 ${returns}`;
  }
  return sentence;
}

function functionDocLines(spec, id) {
  const sentence = functionSentence(spec);
  const style = DOC_STYLE[id] || 'line';

  if (style === 'block') return ['/**', ` * ${sentence}`, ' */'];
  if (style === 'slash') return [`/// ${sentence}`];
  if (style === 'ocaml') return [`(* ${sentence} *)`];

  const prefix = LINE_COMMENT[id] || '//';
  return [`${prefix} ${sentence}`];
}

function looksLikeComment(line, prefix) {
  const text = line.trim();
  if (!text) return false;
  if (text.startsWith(prefix)) return true;
  return (
    text.startsWith('/*') ||
    text.startsWith('*') ||
    text.startsWith('<!--') ||
    text.startsWith('(*')
  );
}

// 目标行上方已经紧邻注释时不再重复插入
function precededByComment(output, prefix) {
  if (output.length === 0) return false;
  const previous = output[output.length - 1];
  if (!previous.trim()) return false;
  return looksLikeComment(previous, prefix);
}

function detectImport(text) {
  if (/^from\s+\S+\s+import\b/.test(text)) return '从模块中引入指定成员';
  if (/^import\b/.test(text)) return '引入所需的模块或依赖';
  if (/^#include\b/.test(text)) return '引入头文件';
  if (/^require(?:_relative)?\b/.test(text)) return '引入外部文件或依赖';
  if (/^use\s+(?!\()/.test(text)) return '引入命名空间或依赖';
  if (/^using\s+(?!\()/.test(text)) return '引入命名空间';
  if (/^library\s*\(/.test(text)) return '加载所需的扩展包';
  return null;
}

function detectType(id, text) {
  let match = text.match(
    /^(?:export\s+)?(?:default\s+)?(?:declare\s+)?(?:(?:public|private|protected|internal|abstract|final|sealed|data|open|partial|static|readonly)\s+)*class\s+([A-Za-z_$][\w$]*)/
  );
  if (match) return `定义类 ${match[1]}，封装相关的数据与行为`;

  match = text.match(
    /^(?:export\s+)?(?:declare\s+)?(?:(?:public|private|protected|internal)\s+)*interface\s+([A-Za-z_$][\w$]*)/
  );
  if (match) return `定义接口 ${match[1]}，约定统一的调用规范`;

  match = text.match(
    /^(?:(?:public|private|protected|internal|pub)\s+)*struct\s+([A-Za-z_]\w*)/
  );
  if (match) return `定义结构体 ${match[1]}`;

  match = text.match(
    /^(?:(?:public|private|protected|internal|pub)\s+)*enum\s+(?:class\s+)?([A-Za-z_]\w*)/
  );
  if (match) return `定义枚举 ${match[1]}`;

  match = text.match(/^(?:pub\s+)?trait\s+([A-Za-z_]\w*)/);
  if (match) return `定义特征 ${match[1]}，声明可复用的行为`;

  match = text.match(
    /^(?:(?:public|private|protected|internal)\s+)*record\s+([A-Za-z_]\w*)/
  );
  if (match) return `定义记录类型 ${match[1]}`;

  match = text.match(/^type\s+([A-Za-z_]\w*)\s+struct\b/);
  if (match) return `定义结构体 ${match[1]}`;

  match = text.match(/^type\s+([A-Za-z_]\w*)\s+interface\b/);
  if (match) return `定义接口 ${match[1]}`;

  if (id === 'typescript') {
    match = text.match(/^(?:export\s+)?type\s+([A-Za-z_$][\w$]*)\s*=/);
    if (match) return `定义类型别名 ${match[1]}`;
  }

  match = text.match(/^protocol\s+([A-Za-z_]\w*)/);
  if (match) return `定义协议 ${match[1]}，约定需要实现的方法`;

  match = text.match(/^extension\s+([A-Za-z_]\w*)/);
  if (match) return `为 ${match[1]} 扩展新的功能`;

  match = text.match(/^object\s+([A-Za-z_]\w*)/);
  if (match) return `定义对象 ${match[1]}`;

  match = text.match(/^impl(?:<[^>]*>)?\s+([A-Za-z_]\w*)/);
  if (match) return `为 ${match[1]} 实现相关方法`;

  if (id === 'fsharp' || id === 'ocaml') {
    match = text.match(/^module\s+([A-Za-z_]\w*)/);
    if (match) return `定义模块 ${match[1]}`;
    match = text.match(/^type\s+([A-Za-z_]\w*)/);
    if (match) return `定义类型 ${match[1]}`;
    match = text.match(/^exception\s+([A-Za-z_]\w*)/);
    if (match) return `定义异常 ${match[1]}`;
  }

  return null;
}

function detectCFunction(id, text) {
  if (C_STATEMENT.test(text)) return null;
  const match = text.match(
    /^(?:(?:static|inline|virtual|const|constexpr|extern|public|private|protected|abstract|final|override|synchronized|native|async|unsafe|explicit|internal|open|sealed)\s+)*(?:[\w:<>\[\],*&.]+(?:\s+[\w:<>\[\],*&.]+)*)\s+\*?\s*((?:[A-Za-z_]\w*::)*[A-Za-z_$][\w$]*)\s*\(([^;{}]*)\)\s*(?:const|override|noexcept)?\s*\{?\s*$/
  );
  if (!match) return null;
  return makeFunction(id, text, match[1], match[2]);
}

function detectFunction(id, text) {
  let match;

  switch (id) {
    case 'python':
      match = text.match(/^(?:async\s+)?def\s+([A-Za-z_]\w*)\s*\(([^)]*)\)/);
      if (match) return makeFunction(id, text, match[1], match[2]);
      break;
    case 'ruby':
      match = text.match(/^def\s+(?:self\.)?([A-Za-z_]\w*[?!=]?)\s*(?:\(([^)]*)\))?/);
      if (match) return makeFunction(id, text, match[1], match[2]);
      break;
    case 'r':
      match = text.match(/^([A-Za-z_.][\w.]*)\s*(?:<-|=)\s*function\s*\(([^)]*)\)/);
      if (match) return makeFunction(id, text, match[1], match[2]);
      break;
    case 'lua':
      match = text.match(/^(?:local\s+)?function\s+([\w.:]+)\s*\(([^)]*)\)/);
      if (match) return makeFunction(id, text, match[1], match[2]);
      break;
    case 'go':
      match = text.match(/^func\s+(?:\([^)]*\)\s*)?([A-Za-z_]\w*)\s*\(([^)]*)\)/);
      if (match) return makeFunction(id, text, match[1], match[2]);
      break;
    case 'rust':
      match = text.match(
        /^(?:pub(?:\([^)]*\))?\s+)?(?:async\s+)?(?:unsafe\s+)?(?:const\s+)?fn\s+([A-Za-z_]\w*)\s*(?:<[^>]*>)?\s*\(([^)]*)\)/
      );
      if (match) return makeFunction(id, text, match[1], match[2]);
      break;
    case 'kotlin':
      match = text.match(
        /^(?:@\w+\s+)*(?:(?:public|private|protected|internal|open|override|abstract|suspend|inline|tailrec|operator|infix|external)\s+)*fun\s+(?:<[^>]*>\s*)?([A-Za-z_]\w*)\s*\(([^)]*)\)/
      );
      if (match) return makeFunction(id, text, match[1], match[2]);
      break;
    case 'swift':
      match = text.match(
        /^(?:@\w+\s+)*(?:(?:public|private|internal|fileprivate|open|static|class|override|mutating|convenience|required|async)\s+)*func\s+([A-Za-z_]\w*)\s*(?:<[^>]*>)?\s*\(([^)]*)\)/
      );
      if (match) return makeFunction(id, text, match[1], match[2]);
      break;
    case 'scala':
      match = text.match(
        /^(?:(?:private|protected|override|final|implicit|inline)\s+)*def\s+([A-Za-z_]\w*)\s*(?:\[[^\]]*\])?\s*\(([^)]*)\)/
      );
      if (match) return makeFunction(id, text, match[1], match[2]);
      break;
    case 'php':
      match = text.match(
        /^(?:(?:public|private|protected|static|final|abstract)\s+)*function\s+&?\s*([A-Za-z_]\w*)\s*\(([^)]*)\)/
      );
      if (match) return makeFunction(id, text, match[1], match[2]);
      break;
    case 'elixir':
      match = text.match(/^defp?\s+([A-Za-z_]\w*[?!]?)\s*(?:\(([^)]*)\))?/);
      if (match) return makeFunction(id, text, match[1], match[2]);
      break;
    case 'pascal':
      match = text.match(/^program\s+([A-Za-z_]\w*)/i);
      if (match) return `主程序 ${match[1]}`;
      match = text.match(/^(?:procedure|function)\s+([A-Za-z_]\w*)\s*(?:\(([^)]*)\))?/i);
      if (match) return makeFunction(id, text, match[1], match[2]);
      break;
    case 'perl':
      match = text.match(/^sub\s+([A-Za-z_]\w*)/);
      if (match) return makeFunction(id, text, match[1]);
      break;
    case 'bash':
      match = text.match(/^(?:function\s+)?([A-Za-z_]\w*)\s*\(\s*\)\s*\{/);
      if (match) return makeFunction(id, text, match[1]);
      break;
    case 'fsharp':
    case 'ocaml':
      match = text.match(/^let\s+(?:rec\s+)?([a-z_]\w*)\s+(.+?)\s*=/);
      if (match) return makeFunction(id, text, match[1], match[2]);
      match = text.match(/^let\s+(?:rec\s+)?([a-z_]\w*)\s*=/);
      if (match) return `定义值 ${match[1]}`;
      break;
    case 'haskell':
      match = text.match(/^([a-z_][\w']*)\s*::/);
      if (match) return `声明函数 ${match[1]} 的类型签名`;
      match = text.match(/^([a-z_][\w']*)\s+(.+?)\s*=/);
      if (match) return makeFunction(id, text, match[1], match[2]);
      match = text.match(/^([a-z_][\w']*)\s*=/);
      if (match) {
        return /^main$/i.test(match[1]) ? '程序入口 main' : `定义常量 ${match[1]}`;
      }
      break;
    case 'erlang':
      match = text.match(/^([a-z][\w@]*)\s*\(([^)]*)\)\s*->/);
      if (match) return makeFunction(id, text, match[1], match[2]);
      break;
    case 'fortran':
      match = text.match(/^program\s+([A-Za-z_]\w*)/i);
      if (match) return `主程序 ${match[1]}`;
      match = text.match(/^(subroutine|function)\s+([A-Za-z_]\w*)\s*(?:\(([^)]*)\))?/i);
      if (match) {
        return makeFunction(id, text, match[2], match[3], {
          kind: match[1].toLowerCase() === 'subroutine' ? '子程序' : '函数',
        });
      }
      break;
    case 'octave':
      match = text.match(
        /^function\s+(?:\[[^\]]*\]\s*=\s*|[\w]+\s*=\s*)?([A-Za-z_]\w*)\s*(?:\(([^)]*)\))?/
      );
      if (match) return makeFunction(id, text, match[1], match[2]);
      break;
    case 'prolog':
      match = text.match(/^([a-z][\w]*)\s*(?:\([^)]*\))?\s*:-/);
      if (match) return `定义规则 ${match[1]}`;
      break;
    case 'lisp':
      match = text.match(/^\((?:defun|defmethod)\s+([\w-]+)/);
      if (match) return makeFunction(id, text, match[1]);
      match = text.match(/^\((?:defmacro)\s+([\w-]+)/);
      if (match) return `定义宏 ${match[1]}`;
      break;
    case 'clojure':
      match = text.match(/^\(defn-?\s+([\w-]+)/);
      if (match) return makeFunction(id, text, match[1]);
      match = text.match(/^\(defmacro\s+([\w-]+)/);
      if (match) return `定义宏 ${match[1]}`;
      break;
    case 'javascript':
    case 'typescript': {
      match = text.match(
        /^(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)\s*\(([^)]*)\)/
      );
      if (match) return makeFunction(id, text, match[1], match[2]);

      match = text.match(
        /^(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:\(([^)]*)\)|([A-Za-z_$][\w$]*))\s*(?::\s*[^=]+?)?=>/
      );
      if (match) return makeFunction(id, text, match[1], match[2] || match[3]);

      match = text.match(
        /^(?:(?:static|async|get|set|public|private|protected|readonly|override)\s+)*([A-Za-z_$][\w$]*)\s*\(([^)]*)\)\s*(?::\s*[^{]+)?\{/
      );
      if (match && !RESERVED_CALLS.has(match[1])) {
        return makeFunction(id, text, match[1], match[2], {
          isConstructor: match[1] === 'constructor',
        });
      }
      break;
    }
    default:
      break;
  }

  if (C_STYLE.has(id)) return detectCFunction(id, text);
  return null;
}

function detectLoop(id, text) {
  let match = text.match(/^for\s*\(([^)]*)\)/);
  if (match) {
    const head = match[1].trim();
    const inMatch = head.match(/\bin\b\s+(.+)$/);
    if (inMatch) return `遍历「${short(inMatch[1])}」中的每个元素`;
    const ofMatch = head.match(/\bof\b\s+(.+)$/);
    if (ofMatch) return `遍历「${short(ofMatch[1])}」中的每个元素`;
    const parts = head.split(';');
    if (parts.length === 3) {
      const condition = parts[1].trim();
      return condition
        ? `循环执行，直到条件「${conditionShort(condition)}」不再成立`
        : '循环执行一段逻辑';
    }
    return `按条件循环：${short(head)}`;
  }

  match = text.match(/^for\s+([\w.$]+)\s+in\s+(.+?)\s*;?\s*(?::|do\b|\{)?\s*$/);
  if (match) return `遍历「${conditionShort(match[2])}」中的每个元素`;

  match = text.match(/^for\s+[\w.]+\s*=\s*(.+?)\s+do\b/);
  if (match) return `依次循环取值「${short(match[1])}」`;

  if (id === 'octave') {
    match = text.match(/^for\s+\w+\s*=\s*(.+?)\s*$/);
    if (match) return `按范围循环：${conditionShort(match[1])}`;
  }

  if (id === 'ocaml') {
    match = text.match(/^for\s+\w+\s*=\s*(.+?)\s+to\s+(.+?)\s+do\b/);
    if (match) return `从「${conditionShort(match[1])}」循环到「${conditionShort(match[2])}」`;
  }

  if (id === 'pascal') {
    match = text.match(/^for\s+\w+\s*:=\s*(.+?)\s+(?:to|downto)\s+(.+?)\s+do\b/i);
    if (match) return `从「${conditionShort(match[1])}」循环到「${conditionShort(match[2])}」`;
  }

  if (id === 'elixir') {
    match = text.match(/^for\s+\w+\s*<-\s*(.+?)\s+do\b/);
    if (match) return `遍历「${conditionShort(match[1])}」中的每个元素`;
  }

  if (id === 'perl') {
    match = text.match(/^for(?:each)?\s+(?:my\s+)?[$@%]?\w+\s*\((.+?)\)/);
    if (match) return `遍历「${conditionShort(match[1])}」中的每个元素`;
  }

  if (id === 'd') {
    match = text.match(/^foreach\s*\(\s*[^;)]+;\s*(.+?)\)/);
    if (match) return `遍历「${conditionShort(match[1])}」中的每个元素`;
  }

  match = text.match(/^for\s+[\w,\s]+:=?\s*range\s+(.+?)\s*\{/);
  if (match) return `遍历「${short(match[1])}」中的每个元素`;

  match = text.match(/^(.+?)\.(?:forEach|map|filter|reduce)\s*\(/);
  if (match) return `遍历「${short(match[1])}」并逐个处理`;

  match = text.match(/^for\s+(.+?)\s*\{/);
  if (match) {
    const head = match[1].trim();
    return head ? `按条件循环：${short(head)}` : '循环执行一段逻辑';
  }

  match = text.match(/^(.+?)\.each(?:_with_index)?\s*(?:do\b|\{)/);
  if (match) return `遍历「${short(match[1])}」中的每个元素`;

  match = text.match(/^foreach\s*\(?\s*(.+?)\s+as\s+(.+?)\)?\s*\{?\s*$/i);
  if (match) return `遍历「${conditionShort(match[1])}」中的每个元素`;

  match = text.match(/^foreach\s*\(?\s*(?:\w+\s+)?\w+\s+in\s+(.+?)\)?\s*\{?\s*$/i);
  if (match) return `遍历「${conditionShort(match[1])}」中的每个元素`;

  match = text.match(/^while\s*\((.+?)\)/);
  if (match) return `当条件「${conditionShort(match[1])}」成立时重复执行`;

  match = text.match(/^while\s+(.+?)\s*:?\s*$/);
  if (match) return `当条件「${conditionShort(match[1])}」成立时重复执行`;

  match = text.match(/^until\s+(.+?)\s*:?\s*$/);
  if (match) return `重复执行，直到「${conditionShort(match[1])}」成立`;

  if (id === 'lisp' || id === 'clojure') {
    if (/^\((?:loop|dotimes|dolist)\b/.test(text)) return '循环处理数据';
    if (/^\(doseq\b/.test(text)) return '遍历集合并处理每个元素';
    if (/^\(for\b/.test(text)) return '遍历序列并生成新的结果';
  }

  if (id === 'fortran') {
    match = text.match(/^do\s+while\s*\((.+?)\)/i);
    if (match) return `当条件「${conditionShort(match[1])}」成立时重复执行`;
    match = text.match(/^do\s+(.+?)\s*$/i);
    if (match) return `按范围循环：${short(match[1])}`;
  }

  return null;
}

function detectBranch(text) {
  let match = text.match(/^\}?\s*switch\s*\((.+?)\)/);
  if (match) return `根据「${short(match[1])}」进行分支选择`;

  match = text.match(/^\}?\s*switch\s+(.+?)\s*\{/);
  if (match) return `根据「${short(match[1])}」进行分支选择`;

  match = text.match(/^match\s+(.+?)\s+with\b/);
  if (match) return `匹配「${short(match[1])}」并进入对应分支`;

  match = text.match(/^match\s+(.+?)\s*(?::|\{)/);
  if (match) return `匹配「${short(match[1])}」并进入对应分支`;

  match = text.match(/^case\s+(.+?)\s+do\b/);
  if (match) return `根据「${short(match[1])}」匹配不同分支`;

  match = text.match(/^case\s+(.+?)\s+in\b/);
  if (match) return `根据「${short(match[1])}」进行分支选择`;

  if (/^cond\s+do\b/.test(text)) return '按条件选择要执行的分支';

  return null;
}

function detectException(id, text) {
  if (/^(?:try|tryCatch)\b/.test(text)) return '尝试执行，捕获可能出现的异常';
  if (id === 'ruby' && /^begin\b/.test(text)) return '开始一段可能出错的逻辑';

  const catchMatch = text.match(/^(?:catch|except|rescue|rescue_from)\b\s*(?:\(?([\w\s,.:]+)\)?)?/);
  if (catchMatch) {
    const errorName = short(catchMatch[1] || '', 24);
    return errorName ? `捕获并处理异常：${errorName}` : '捕获并处理异常';
  }

  if (/^finally\b/.test(text)) return '无论是否发生异常，最后都会执行';
  return null;
}

function detectCondition(text) {
  let match = text.match(/^\}?\s*else\s+if\s*\(([^)]*)\)/);
  if (match) return `否则如果「${conditionShort(match[1])}」，继续判断`;

  match = text.match(/^\}?\s*(?:elif|elsif)\s+(.+?)\s*:?\s*$/);
  if (match) return `否则如果「${conditionShort(match[1])}」，继续判断`;

  match = text.match(/^\}?\s*else\s*:?\s*\{?\s*$/);
  if (match) return '否则执行另一分支';

  match = text.match(/^\}?\s*if\s*\(([^)]*)\)/);
  if (match) return `如果「${conditionShort(match[1])}」，执行以下逻辑`;

  match = text.match(/^\}?\s*if\s+(.+?)\s*(?::|then\b|\{)/);
  if (match) return `如果「${conditionShort(match[1])}」，执行以下逻辑`;

  match = text.match(/^\}?\s*unless\s+(.+?)\s*$/);
  if (match) return `除非「${conditionShort(match[1])}」，否则执行另一分支`;

  match = text.match(/^\}?\s*if\s+(.+?)\s*$/);
  if (match) return `如果「${conditionShort(match[1])}」，执行以下逻辑`;

  return null;
}

function detectSql(text) {
  const upper = text.toUpperCase();
  if (/^SELECT\b/.test(upper)) return '查询所需的数据';
  if (/^CREATE\s+TABLE\b/.test(upper)) return '创建数据表';
  if (/^CREATE\s+(?:UNIQUE\s+)?INDEX\b/.test(upper)) return '创建索引';
  if (/^INSERT\s+INTO\b/.test(upper)) return '插入新的数据记录';
  if (/^UPDATE\b/.test(upper)) return '更新已有数据';
  if (/^DELETE\s+FROM\b/.test(upper)) return '删除数据记录';
  if (/^WITH\b/.test(upper)) return '使用临时结果集进行查询';
  if (/^DROP\s+TABLE\b/.test(upper)) return '删除数据表';
  if (/^ALTER\s+TABLE\b/.test(upper)) return '修改数据表结构';
  return null;
}

function describeOutput(text) {
  const isConsole = /^console\./.test(text) || /^System\.out/.test(text);
  const argsMatch = text.match(/\(([\s\S]*)\)\s*;?\s*$/);
  const args = argsMatch ? argsMatch[1].trim() : '';

  if (!args) return isConsole ? '在控制台输出一个空行' : '输出一个空行';

  let match = args.match(/^(['"])(.*?)\1\s*\*\s*(\d+)$/);
  if (match) {
    return `打印由 ${match[3]} 个 ${match[1]}${match[2]}${match[1]} 组成的字符串`;
  }

  match = args.match(/^(\d+)\s*\*\s*(['"])(.*?)\2$/);
  if (match) {
    return `打印由 ${match[1]} 个 ${match[2]}${match[3]}${match[2]} 组成的字符串`;
  }

  match = args.match(/^(['"])(.*?)\1$/);
  if (match) {
    return isConsole
      ? `在控制台输出文本 ${match[1]}${match[2]}${match[1]}`
      : `打印文本 ${match[1]}${match[2]}${match[1]}`;
  }

  if (/^(?:f['"]|`)/.test(args)) {
    return isConsole ? '在控制台输出格式化文本' : '打印格式化文本';
  }

  if (/^[A-Za-z_$][\w$]*$/.test(args)) {
    return isConsole ? `在控制台输出变量 ${args} 的值` : `打印变量 ${args} 的值`;
  }

  if (splitParams(args).length > 1) {
    return isConsole ? '在控制台输出多个值' : '打印多个值';
  }

  return isConsole
    ? `在控制台输出 ${short(args, 24)} 的结果`
    : `打印 ${short(args, 24)} 的结果`;
}

function detectStatement(id, text) {
  const output = text.match(
    /^(?:System\.out\.print(?:ln|f)?|console\.(?:log|info|warn|error)|fmt\.(?:Print|Printf|Println)|IO\.puts|Logger\.\w+|printf|println|print|puts|echo|cat|disp|writeln|write|cout|cerr|say)\b/
  );
  if (output) return describeOutput(text);

  if (
    /^(?:input|readline|scanf|gets|getline|read_line|Console\.ReadLine|fmt\.Scan(?:ln|f)?|cin)\b/.test(
      text
    )
  ) {
    return '读取用户输入';
  }

  if (/^return\s*;?\s*$/.test(text)) return '结束函数并返回';
  const returned = text.match(/^return\s+(.+?)\s*;?\s*$/);
  if (returned) return `返回 ${short(returned[1], 30)} 的计算结果`;

  if (/^break\b/.test(text)) return '跳出当前循环';
  if (/^(?:continue|next)\b/.test(text)) return '跳过本次循环，继续下一次';

  let match = text.match(/^(let|const|var|val|my|local|static|final|auto|register)\s+([A-Za-z_$][\w$]*)/);
  if (match) {
    const constant = /^(const|final)$/.test(match[1]);
    return `定义${constant ? '常量' : '变量'} ${match[2]}`;
  }

  match = text.match(
    /^(?:this\.|self\.)([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)\s*=\s*(.+?)\s*;?\s*$/
  );
  if (match) return `用 ${short(match[2], 20)} 更新当前对象的 ${match[1]} 属性`;

  match = text.match(
    /^([A-Za-z_$][\w$]*)\s*:\s*([^=;]+)\s*=\s*(.+?)\s*;?\s*$/
  );
  if (match) {
    return `定义 ${match[2].trim()} 类型的变量 ${match[1]}，初始值为 ${short(match[3], 24)}`;
  }

  match = text.match(
    /^([A-Za-z_][\w:<>\[\],*&.]*(?:\s+[A-Za-z_][\w:<>\[\],*&.]*)*)\s+([A-Za-z_$][\w$]*)\s*(?::=|=)(?!=)\s*(.+?)\s*;?\s*$/
  );
  if (match) {
    return `定义 ${match[1].trim()} 类型的变量 ${match[2]}，初始值为 ${short(match[3], 24)}`;
  }

  match = text.match(/^([A-Za-z_$][\w$.]*)\s*(=|\+=|-=|\*=|\/=|<-)\s*(.+?)\s*;?\s*$/);
  if (match) {
    const [, name, operator, value] = match;
    if (operator === '+=') return `将 ${name} 增加 ${short(value, 20)}`;
    if (operator === '-=') return `将 ${name} 减少 ${short(value, 20)}`;
    if (operator === '*=') return `将 ${name} 乘以 ${short(value, 20)}`;
    if (operator === '/=') return `将 ${name} 除以 ${short(value, 20)}`;
    return `将 ${short(value, 24)} 赋值给 ${name}`;
  }

  match = text.match(/^([A-Za-z_]\w*)\s*:=\s*(.+?)\s*;?\s*$/);
  if (match) return `将 ${short(match[2], 24)} 赋值给 ${match[1]}`;

  match = text.match(/^([A-Za-z_]\w*)\s*(?:\+\+|--)\s*;?\s*$/);
  if (match) return `将变量 ${match[1]} 加一或减一`;

  match = text.match(/^@\w+/);
  if (match) return `为下面的定义应用 ${match[0]} 装饰器`;

  match = text.match(/^([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)\s*\(/);
  if (match) return `调用 ${match[1]} 函数`;

  match = text.match(/^([A-Za-z_$][\w$]*)\??\s*:\s*([^;]+);?$/);
  if (match) return `声明 ${match[1]} 属性，类型为 ${short(match[2], 24)}`;

  return null;
}

function fallbackStatement(text) {
  if (/^[)\]}]/.test(text) || /[,]$/.test(text)) return null;
  if (/^(?:end|fi|done|esac|endif|else|elif|elsif|when|otherwise|loop|select|default)\b/i.test(text)) {
    return null;
  }
  if (/^<\/?[a-zA-Z]/.test(text)) return null;
  if (!/[A-Za-z_\u4e00-\u9fa5]/.test(text)) return null;
  return `执行 ${short(text, 36)}`;
}

function describeLine(id, line) {
  const text = line.trim();
  if (!text) return null;

  if (id === 'sql') return detectSql(text);

  return (
    detectImport(text) ||
    detectType(id, text) ||
    detectFunction(id, text) ||
    detectException(id, text) ||
    detectBranch(text) ||
    detectLoop(id, text) ||
    detectCondition(text) ||
    detectStatement(id, text) ||
    fallbackStatement(text)
  );
}

const HTML_LABELS = {
  html: '页面根节点，声明文档整体结构',
  head: '文档头部，包含元信息与样式资源',
  body: '页面主体内容',
  header: '页头区域',
  nav: '导航栏',
  main: '页面主要内容区',
  section: '内容区块',
  article: '文章内容',
  aside: '侧边栏',
  footer: '页脚区域',
  form: '表单区域，收集用户输入',
  table: '表格数据展示',
  script: '脚本逻辑',
  style: '样式定义',
  canvas: '画布绘制区域',
  svg: '矢量图形',
  video: '视频内容',
  audio: '音频内容',
  details: '可折叠的详情内容',
  dialog: '弹窗内容',
  figure: '插图与说明',
  fieldset: '表单分组',
};

function annotateHtml(code) {
  const { lines, newline } = splitLines(code);
  const output = [];
  let count = 0;

  for (const line of lines) {
    const text = line.trim();
    const match = text.match(/^<([a-zA-Z][\w-]*)\b([^>]*)>/);
    const label = match ? HTML_LABELS[match[1].toLowerCase()] : null;

    if (label && !precededByComment(output, '<!--')) {
      let desc = label;
      const attr = match[2].match(/\b(?:id|class)\s*=\s*["']([^"']+)["']/);
      if (attr) desc += `：${short(attr[1], 30)}`;
      output.push(`${indentOf(line)}<!-- ${desc} -->`);
      count += 1;
    }

    output.push(line);
  }

  return { code: output.join(newline), count };
}

export function annotateCode(code, languageId) {
  if (typeof code !== 'string' || !code.trim()) return { code, count: 0 };
  if (languageId === 'html') return annotateHtml(code);

  const linePrefix = LINE_COMMENT[languageId];
  const block = BLOCK_COMMENT[languageId];
  if (!linePrefix && !block) return { code, count: 0 };

  const prefix = linePrefix || block[0];
  const { lines, newline } = splitLines(code);
  const output = [];
  let count = 0;

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (!line.trim() || looksLikeComment(line, prefix) || precededByComment(output, prefix)) {
      output.push(line);
      continue;
    }

    const desc = describeLine(languageId, line);
    if (desc) {
      const indent = indentOf(line);
      if (typeof desc === 'string') {
        const text = naturalize(desc);
        const comment = block
          ? `${block[0]} ${text} ${block[1]}`
          : `${linePrefix} ${text}`;
        output.push(`${indent}${comment}`);
      } else if (desc.type === 'function') {
        if (!desc.returnType) {
          const inferred = collectReturns(lines, index, languageId);
          if (inferred.length > 0) {
            desc.inferredReturns = inferred;
          } else if (IMPLICIT_RETURN.has(languageId)) {
            const last = lastBodyExpression(lines, index);
            if (last) desc.inferredReturns = [last];
          }
        }
        if (languageId === 'perl' && desc.params.length === 0) {
          const perlParams = collectPerlParams(lines, index);
          if (perlParams.length > 0) desc.params = perlParams;
        }
        const docLines = functionDocLines(desc, languageId);
        for (const docLine of docLines) output.push(`${indent}${docLine}`);
      }
      count += 1;
    }
    output.push(line);
  }

  return { code: output.join(newline), count };
}
