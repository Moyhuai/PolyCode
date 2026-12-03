import test from 'node:test';
import assert from 'node:assert/strict';
import { annotateCode } from '../src/lib/annotate.js';
import { LANGUAGES } from '../src/data/languages.js';

test('空代码不生成注释，直接返回原内容', () => {
  assert.deepEqual(annotateCode('', 'javascript'), { code: '', count: 0 });
  assert.deepEqual(annotateCode('   \n  ', 'python'), { code: '   \n  ', count: 0 });
});

test('Java 函数注释包含结构、参数类型与返回值', () => {
  const code = 'public int add(int a, int b) {\n  return a + b;\n}\n';
  const result = annotateCode(code, 'java');

  assert.ok(result.count >= 1);
  assert.match(result.code, /\/\*\*/);
  assert.match(result.code, /定义 add 函数/);
  assert.match(result.code, /接收参数 a（int）、b（int）/);
  assert.match(result.code, /返回 int 类型的结果/);
  for (const line of code.trimEnd().split('\n')) {
    assert.ok(result.code.includes(line), `原始代码行被修改：${line}`);
  }
});

test('TypeScript 箭头函数识别参数类型与返回类型', () => {
  const code = 'const add = (a: number, b: number): number => a + b;\n';
  const result = annotateCode(code, 'typescript');

  assert.match(result.code, /接收参数 a（number）、b（number）/);
  assert.match(result.code, /返回 number 类型的结果/);
});

test('Python 函数注释使用 # 并包含返回值', () => {
  const code = 'def calc(a: int, b: int) -> int:\n    return a * b\n';
  const result = annotateCode(code, 'python');

  assert.match(result.code, /# 定义 calc 函数，用于完成数值计算/);
  assert.match(result.code, /# .*接收参数 a（int）、b（int）/);
  assert.match(result.code, /# .*返回 int 类型的结果/);
});

test('Rust 函数使用 /// 文档注释', () => {
  const code = 'pub fn add(a: i32, b: i32) -> i32 {\n    a + b\n}\n';
  const result = annotateCode(code, 'rust');

  assert.match(result.code, /^\/\/\/ 定义 add 函数/m);
  assert.match(result.code, /^\/\/\/ .*接收参数 a（i32）、b（i32）/m);
  assert.match(result.code, /^\/\/\/ .*返回 i32 类型的结果/m);
});

test('OCaml 使用 (* *) 注释，避免生成非法 //', () => {
  const code = 'let add (a: int) (b: int) =\n  a + b\n';
  const result = annotateCode(code, 'ocaml');

  assert.match(result.code, /^\(\* 定义 add 函数/);
  assert.match(result.code, /接收参数 a（int）、b（int）/);
  assert.match(result.code, /返回 a \+ b 的计算结果/);
  assert.ok(result.code.includes(' *)'));
  assert.ok(!result.code.includes('//'));
});

test('没有函数或控制结构时也会为普通语句生成注释', () => {
  const code = 'print("="*20)\n';
  const result = annotateCode(code, 'python');

  assert.equal(result.count, 1);
  assert.match(result.code, /# 打印由 20 个 "=" 组成的字符串/);
});

test('识别变量声明、赋值与函数调用', () => {
  const code = 'count = 0\ncount += 1\nconsole.log(count)\n';
  const result = annotateCode(code, 'javascript');

  assert.match(result.code, /将 0 赋值给 count/);
  assert.match(result.code, /将 count 增加 1/);
  assert.match(result.code, /在控制台输出变量 count 的值/);
});

test('无显式返回类型时从 return 语句推断返回值', () => {
  const code = 'function add(a, b) {\n  return a + b;\n}\n';
  const result = annotateCode(code, 'javascript');

  assert.match(result.code, /返回 a \+ b 的计算结果/);
});

test('隐式返回语言从函数体最后一行推断返回值', () => {
  const code = 'def add(a, b)\n  a + b\nend\n';
  const result = annotateCode(code, 'ruby');

  assert.match(result.code, /返回 a \+ b 的计算结果/);
});

test('Pascal 使用分号分隔参数，并识别返回类型', () => {
  const code = 'function Add(a: Integer; b: Integer): Integer;\nbegin\n  Add := a + b;\nend;\n';
  const result = annotateCode(code, 'pascal');

  assert.match(result.code, /接收参数 a（Integer）、b（Integer）/);
  assert.match(result.code, /返回 Integer 类型的结果/);
});

test('Perl 从 my (...) = @_ 中提取函数参数', () => {
  const code = 'sub add {\n  my ($a, $b) = @_;\n  return $a + $b;\n}\n';
  const result = annotateCode(code, 'perl');

  assert.match(result.code, /接收参数 a、b/);
  assert.match(result.code, /返回 \$a \+ \$b 的计算结果/);
});

test('类、循环、条件等代码结构逐段生成注释', () => {
  const code = `class User {
  constructor(name) {
    this.name = name;
  }
}

for (const item of items) {
  if (item) {
    console.log(item);
  }
}
`;
  const result = annotateCode(code, 'javascript');

  assert.match(result.code, /\/\/ 定义类 User/);
  assert.match(result.code, /构造函数 constructor/);
  assert.match(result.code, /逐个遍历 items 中的元素/);
  assert.match(result.code, /当 item 成立时，执行下面的代码/);
});

test('已有注释时重复执行不会重复插入', () => {
  const code = 'public int add(int a, int b) {\n  return a + b;\n}\n';
  const first = annotateCode(code, 'java');
  const second = annotateCode(first.code, 'java');

  assert.ok(first.count > 0);
  assert.equal(second.count, 0);
  assert.equal(second.code, first.code);
});

test('HTML 使用 HTML 注释标注页面结构', () => {
  const code = '<body>\n  <section class="hero">\n    <h1>Hi</h1>\n  </section>\n</body>\n';
  const result = annotateCode(code, 'html');

  assert.match(result.code, /<!-- 页面主体内容 -->/);
  assert.match(result.code, /<!-- 内容区块：hero -->/);
});

test('保留原始换行符（CRLF）', () => {
  const code = 'def add(a, b):\r\n    return a + b\r\n';
  const result = annotateCode(code, 'python');

  assert.ok(result.code.includes('\r\n'));
  assert.ok(!/(^|[^\r])\n/.test(result.code));
});

test('全部内置语言的默认示例都能生成注释', () => {
  for (const language of LANGUAGES) {
    const result = annotateCode(language.snippet, language.editor);
    assert.ok(result.count > 0, `${language.name} 的默认示例未生成注释`);
  }
});
