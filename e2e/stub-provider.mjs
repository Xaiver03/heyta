/**
 * 确定性假端点：一个最小的 OpenAI 兼容 `/v1/chat/completions`。
 *
 * ─────────────────────────────────────────────────────────────────────────
 * ## 🔴 为什么门禁**必须**用它，而不是接真模型
 *
 * 本仓库已经有接真端点的验收（`scripts/verify-ai-*-live.mjs`、
 * `apps/web/tests/journey-ai-memory.integration.spec.tsx`）。实测过一次教训：
 * 在有并发负载时，真端点那条旅程测试会**偶发超时**（该测试文件第 310–312 行
 * 自己写明了"单独跑必过、成套并行跑偶发失败"）。
 *
 * 把它当门禁的后果是：**门禁的红绿取决于别人的服务器和本机负载**，
 * 于是"红了"不再意味着"代码坏了"，门禁立刻失去意义 —— 而一个会被忽略的门禁
 * 比没有门禁更糟。
 *
 * 所以这里的取舍是明确的：
 *   * **门禁**用这个假端点 → 确定性、离线、毫秒级、可断言"真的发了请求"
 *   * **真端点验收**继续独立存在，作为"能不能对接真世界"的补充证据，
 *     但**不参与**门禁判定
 *
 * ## 它按什么路由到不同功能
 *
 * 靠**系统提示词的首句**区分（那四句是各功能唯一的、稳定可辨的标识）。
 * 不靠 model 名、不靠 URL —— 那些在配置里是可变的。
 *
 * ## `/__requests` 是给测试用的
 *
 * 门禁要能证明"浏览器里真的发出了网络请求"，而不是组件内部伪造了一个结果。
 * 所以这里记录每次调用的功能名，测试可以读回来自证。
 */
import { createServer } from 'node:http';

const PORT = Number(process.env['STUB_PORT'] ?? 4319);

/** 系统提示词首句 → 功能名。改那四句提示词时必须同步改这里。 */
const ROUTES = [
  ['你是一个任务捕获助手', 'capture'],
  ['你是一个任务拆解助手', 'breakdown'],
  ['你是一个任务优先级排序助手', 'prioritize'],
  ['你是一个任务耗时估计助手', 'duration-estimate'],
  // 对话助手（W12）。判据是它系统提示词的首句 —— 与其他四行同一条规则。
  ['你是 heyta 任务管理器里的助手', 'assistant'],
  // 🔴 单步工具面板（W5）。它过去**不在表里**，所以这个假端点从来不会为它回
  // `tool_calls` —— 那条路径在浏览器级证据里是空的，不是"测了没测到"。
  ['你是 heyta 任务管理器的工具选择器', 'tool-calling'],
];

/** 每次调用的记录，给测试断言用。 */
const calls = [];

/**
 * 回 SSE 还是回整份 JSON。
 *
 * 🔴 默认**关**，由 `/__reset?stream=1` 显式打开：这个桩被十来个用例共用，
 * 悄悄把所有人换成流式会让"某条断言变绿/变红"无法归因到它自己那一处改动。
 * 开着的用例必须自己声明（`resetStub(request, { stream: true })`）。
 */
let streamMode = false;

/**
 * 流到**第一片正文之后停住**，等 `/__barrier/release` 再继续。
 *
 * 🔴 这是"逐字出现"唯一能**确定性**断言的办法：不 hold 的话两片之间只隔 20ms，
 * 断言要么看不见、要么靠运气（§7 元规则 2：「一条永远通过的判据比没有判据更糟」）。
 * 停住之后，测试看到的是**真的半句**：前半片在屏幕上、后半片还没到。
 */
let streamHold = false;

/** 被挂起的流继续函数（与 `heldResponses` 同一用途，只是粒度在"帧"上）。 */
const heldStreamSteps = [];

/**
 * 可由浏览器验收控制的响应屏障。
 *
 * 运行中状态必须在请求真的飞行时观测，不能用 sleep 猜竞态。验收先打开
 * `/__barrier/hold`，等请求进入 `calls` 后跨视图，再用 `/__barrier/release`
 * 放行。仅暂停模型响应，不改变请求计数或请求体。
 */
let barrierHeld = false;
const heldResponses = [];

function releaseHeldResponses() {
  const pending = heldResponses.splice(0, heldResponses.length);
  for (const respond of pending) respond();
}

/**
 * 各功能的确定性响应。
 *
 * ⚠️ 形状必须与 `packages/app-host/src/ai-*.ts` 的解析器严格一致 ——
 * 这里写错的话，失败会表现为"组件说解析不了"，而不是"假端点错了"，
 * 排查时会绕远路。改解析器时同步改这里。
 */
function respond(feature, userContent) {
  switch (feature) {
    case 'breakdown':
      // 解析器要 `- ` 开头的行，3–8 项。
      return ['- 起草公告文案', '- 走一遍回归测试', '- 通知值班同学', '- 部署并观察半小时'].join(
        '\n',
      );

    case 'capture':
      // 只输出 JSON 对象；`dueDate` 故意省略 —— 假端点不该"猜"日期，
      // 那正是 `ai-capture` 反复强调的"不确定就省略"。
      return JSON.stringify({ title: '修复登录页在 Safari 上的错位', priority: 'high' });

    case 'prioritize': {
      // 🔴 id 必须来自输入。假端点**故意不做任何编造** ——
      // 如果它编一个 id，而被 `parsePrioritizeResult` 的白名单挡掉，
      // 测试就会绿着通过，却什么都没验证。
      const ids = [...userContent.matchAll(/"id"\s*:\s*"([^"]+)"/g)].map((m) => m[1]);
      const flavors = ['high', 'medium', 'low', 'none'];
      return JSON.stringify(
        ids.map((id, i) => ({
          id,
          priority: flavors[i % flavors.length],
          reason: `假端点给出的第 ${String(i + 1)} 条理由`,
        })),
      );
    }

    case 'duration-estimate':
      // 解析器要一个纯整数。
      return '90';

    default:
      return '假端点不认识这个请求';
  }
}

/**
 * Deterministic tool calls for browser journeys that need a specific write.
 *
 * The sentinel is deliberately carried in the user message so the test still
 * exercises the real browser -> routed provider -> assistant parser path. It
 * is only a fixture selector; the app remains responsible for validating the
 * arguments, producing a proposal, and requiring confirmation.
 *
 * Shape: `QA_TOOL:{"name":"...","arguments":{...}}` (one line).
 */
function qaToolCall(userContent) {
  const matches = [...userContent.matchAll(/QA_TOOL\s*:\s*(\{[^\n]+\})/gu)];
  const last = matches.at(-1)?.[1];
  if (last === undefined) return undefined;
  try {
    const parsed = JSON.parse(last);
    if (
      parsed === null ||
      typeof parsed !== 'object' ||
      typeof parsed.name !== 'string' ||
      parsed.name.trim() === '' ||
      parsed.arguments === null ||
      typeof parsed.arguments !== 'object' ||
      Array.isArray(parsed.arguments)
    ) {
      return undefined;
    }
    return { name: parsed.name, arguments: JSON.stringify(parsed.arguments) };
  } catch {
    return undefined;
  }
}

/**
 * CORS 头 —— 给**真浏览器**放行。
 *
 * 🔴 这一段是接真浏览器时补的，值得记下为什么：假端点跑在
 * `127.0.0.1:4319`，而被测应用跑在 `127.0.0.1:4318` —— **不同源**。
 * 浏览器会对"带 `authorization` / `content-type: application/json` 的 POST"
 * 先发一次 OPTIONS 预检，再要求响应带 `access-control-allow-origin`。
 *
 * 缺了它的症状**极具误导性**：请求在 DevTools 里是 CORS 拒绝，
 * 而应用层拿到的是 `TypeError: Failed to fetch` ——
 * 界面把它渲染成「无法连接端点：Failed to fetch」，
 * 看起来像"端点没起来"或"地址填错了"，而假端点其实活得很好
 * （`/__requests` 里 count 一直是 0）。排查会绕很远。
 *
 * ⚠️ jsdom 版旅程（`apps/web/tests/journey-ai-memory.integration.spec.tsx`）
 * 看不到这个问题：它用 Node 的 fetch，**没有同源策略**。
 * 这正是"真浏览器比 jsdom 严格"的一个具体例子。
 */
const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
};

/**
 * 🔴 **来源白名单模式 —— 让假端点会"拒绝"，这条判据才有牙齿。**
 *
 * 为什么必须有这一段（实测 2026-10-02，Ollama 0.23.2）：
 * 本机端点对**非回环来源**回 `403`、`Content-Length: 0`、**且完全不带 `ACAO`**。
 * 于是浏览器把它拦成 `TypeError: Failed to fetch`，应用侧只能归成 `'network'`，
 * 而上面那段注释描述的症状**正是用户实际看到的那一句**。
 *
 * 原来这个假端点无条件回 `ACAO: *`、根本不读 `Origin` ⇒ 它**结构上不可能复现**
 * 这一类缺陷 —— 判据只测了放行那一侧，所以缺陷在开发阶段永远看不见
 * （同理：所有人都在 localhost 上测，而回环来源是被放行的）。
 *
 * 用法：`STUB_ORIGIN_ALLOWLIST='http://127.0.0.1:4318,http://localhost:4318'`。
 * 语义照抄 Ollama：
 * - **没设这个变量 ⇒ 逐字保持从前的放行行为**（既有套件零影响，这是刻意的）；
 * - 无 `Origin` 头 ⇒ 放行（那是非浏览器调用，比如测试自己 curl）；
 * - `Origin` 在白名单里 ⇒ 放行，并**回显该来源**（`Vary: Origin`，与 Ollama 一致）；
 * - `Origin` 不在白名单里 ⇒ **403 且不带任何 CORS 头** ——
 *   🔴 少一个"顺手回个 ACAO 让错误更可读"都不行，那样浏览器的拦法就变了，
 *   测出来的就不再是真症状。
 */
const ORIGIN_ALLOWLIST = (process.env['STUB_ORIGIN_ALLOWLIST'] ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter((s) => s !== '');

/**
 * 放行时该回哪些 CORS 头。
 *
 * 🔴 2026-10-24 修：默认模式**也**回显来源并带 `allow-credentials`。
 *
 * 原来默认模式无条件回 `ACAO: *`。而带凭据的请求（`fetch(…, { credentials: 'include' })`）
 * 在浏览器里**不接受** `*` —— 症状是 CORS 拒绝 + 控制台一条
 * `The value of the 'Access-Control-Allow-Origin' header in the response must not be
 * the wildcard '*' when the request's credentials mode is 'include'`。
 * 本仓 2026-10-24 就吃了一次：`/api/auth/central/config` 是带凭据的，
 * 于是**整个后台套件 9 条**因为一个与后台无关的接口全红。
 *
 * 回显 `Origin` 是 CORS 规范里"给凭据放行"的正确写法，它**不放松任何判据**：
 * 来源白名单模式（`STUB_ORIGIN_ALLOWLIST`）的分支一个字没动。
 * ⚠️ 没有 `Origin` 头（非浏览器调用，例如测试自己 curl）时仍回 `*`。
 */
function corsFor(origin) {
  if (ORIGIN_ALLOWLIST.length === 0) {
    if (origin === undefined) return CORS_HEADERS;
    return {
      ...CORS_HEADERS,
      'access-control-allow-origin': origin,
      'access-control-allow-credentials': 'true',
      vary: 'Origin',
    };
  }
  if (origin === undefined || !ORIGIN_ALLOWLIST.includes(origin)) return undefined;
  return {
    'access-control-allow-origin': origin,
    'access-control-allow-headers': '*',
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    vary: 'Origin',
  };
}

const server = createServer((req, res) => {
  const url = req.url ?? '/';

  // 🔴 来源闸门放在**最前面**，先于预检与所有路由 —— 真端点就是这么做的，
  // 而且若放在后面，`/__requests` 这类诊断路径会变成绕过白名单的侧门。
  if (ORIGIN_ALLOWLIST.length > 0) {
    const origin = req.headers['origin'];
    const allowed =
      typeof origin !== 'string' || ORIGIN_ALLOWLIST.includes(origin);
    if (!allowed) {
      // 403、零 CORS 头、零 body —— 三个都必须，否则浏览器的拦法就不是真形状。
      res.writeHead(403, { 'content-length': '0' });
      res.end();
      return;
    }
  }
  const cors = corsFor(typeof req.headers['origin'] === 'string' ? req.headers['origin'] : undefined)
    ?? CORS_HEADERS;

  // 预检请求：只回头，没有 body。
  if (req.method === 'OPTIONS') {
    res.writeHead(204, cors);
    res.end();
    return;
  }

  // 测试用它来断言"真的发起了网络请求"。
  if (url.startsWith('/__requests')) {
    res.writeHead(200, { ...cors, 'content-type': 'application/json' });
    res.end(JSON.stringify({ count: calls.length, calls }));
    return;
  }

  // `/__reset` 让每个用例从干净的计数开始。
  if (url.startsWith('/__reset')) {
    calls.length = 0;
    streamMode = url.includes('stream=1');
    streamHold = url.includes('hold=1');
    heldStreamSteps.length = 0;
    res.writeHead(200, { ...cors, 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: true, stream: streamMode }));
    return;
  }

  // 真浏览器验收用它锁住/放行模型响应，避免以固定等待时间猜请求竞态。
  if (url.startsWith('/__barrier/')) {
    const action = url.slice('/__barrier/'.length).split('?')[0];
    if (action === 'hold') barrierHeld = true;
    else if (action === 'release') {
      barrierHeld = false;
      releaseHeldResponses();
      for (const step of heldStreamSteps.splice(0)) step();
    } else if (action === 'reset') {
      barrierHeld = false;
      releaseHeldResponses();
    } else {
      res.writeHead(404, { ...cors, 'content-type': 'application/json' });
      res.end('{"error":"未知屏障动作"}');
      return;
    }
    res.writeHead(200, { ...cors, 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: true, held: barrierHeld, pending: heldResponses.length }));
    return;
  }

  if (!url.includes('/chat/completions')) {
    res.writeHead(404, { ...cors, 'content-type': 'application/json' });
    res.end('{"error":"只实现了 /v1/chat/completions"}');
    return;
  }

  let body = '';
  req.on('data', (c) => {
    body += c;
  });
  req.on('end', () => {
    let parsed;
    try {
      parsed = JSON.parse(body);
    } catch {
      res.writeHead(400, { ...cors, 'content-type': 'application/json' });
      res.end('{"error":"请求体不是 JSON"}');
      return;
    }

    const messages = Array.isArray(parsed?.messages) ? parsed.messages : [];
    const system = messages
      .filter((m) => m?.role === 'system')
      .map((m) => String(m?.content ?? ''))
      .join('\n');
    const user = messages
      .filter((m) => m?.role === 'user')
      .map((m) => String(m?.content ?? ''))
      .join('\n');

    const hit = ROUTES.find(([marker]) => system.includes(marker));
    const feature = hit?.[1] ?? 'unknown';
    // 🔴 多步循环的形状在这里要看得见：请求里有没有 `role:'tool'` 的结果，
    // 就是"这是第几步"的判据。测试靠 `/__requests` 里的这个字段自证
    // "观察结果真的被回送给了模型"，而不是只有界面渲染了个数字。
    const hasToolResult = messages.some((m) => m?.role === 'tool');
    const toolStep = messages.filter((m) => m?.role === 'tool').length;
    // 记录请求里带了几张图（多模态 content parts）。用来证明"图片真的出境了"，
    // 而不是只看界面画了个 chip。与既有字段一样只是**只读诊断**，不改响应行为。
    const imageParts = messages.reduce(
      (n, m) => n + (Array.isArray(m?.content) ? m.content.filter((p) => p?.type === 'image_url').length : 0),
      0,
    );
    calls.push({ feature, systemHead: system.slice(0, 40), hasToolResult, toolStep, imageParts });

    /**
     * 助手是**唯一**要回 `tool_calls` 的功能（其余四个只要一段文本）。
     *
     * 脚本是确定的：没有工具结果 ⇒ 要求调一次 `list_tasks`；
     * 有工具结果 ⇒ 把结果数说回去并收尾。
     * ⚠️ 工具名只挑目录里**一定存在**的那个，参数不带任何编造的 id ——
     * 与上面 `prioritize` 那条同一纪律：假端点编造 id 会让判据白测。
     */
    /**
     * 🔴 **两个入口都要回 `tool_calls`**：助手（多步）与单步工具面板（W5）。
     *
     * 单步那条的脚本同样是确定的，而且**不许自己编标题**：
     * 只有用户的话里带"新建任务：<标题>"这个哨兵时才回 `create_task`，
     * 标题**逐字取自请求里的那段用户文本**。于是测试断言的是
     * "我打进去那几个字最后出现在任务列表里"，
     * 而不是"假端点随口说的一个词凑巧被界面渲染出来了"。
     */
    // ⚠️ **不能锚 `^`**：出境的用户文本带着前缀（`ai-tool-call.ts` 的
    // `user: \`用户这句话：${source.text}\``），整串并不以"新建任务"开头。
    const createTitle = /新建任务[：:]([^\r\n]+)$/u.exec(user.trim());
    const qaCall = feature === 'assistant' ? qaToolCall(user) : undefined;
    const message =
      feature === 'tool-calling'
        ? {
            role: 'assistant',
            content: null,
            tool_calls: [
              createTitle
                ? {
                    id: 'stub-call-write',
                    type: 'function',
                    function: {
                      name: 'create_task',
                      arguments: JSON.stringify({ title: createTitle[1].trim() }),
                    },
                  }
                : {
                    id: 'stub-call-read',
                    type: 'function',
                    function: { name: 'list_tasks', arguments: '{}' },
                  },
            ],
          }
        : feature === 'assistant' && !hasToolResult
        ? {
            role: 'assistant',
            content: null,
            tool_calls: [
              qaCall
                ? {
                    id: 'stub-qa-tool',
                    type: 'function',
                    function: qaCall,
                  }
                : createTitle
                ? {
                    id: 'stub-assistant-write', type: 'function',
                    function: { name: 'create_task', arguments: JSON.stringify({ title: createTitle[1].trim() }) },
                  }
                : {
                    id: 'stub-call-1', type: 'function',
                    function: { name: 'list_tasks', arguments: '{}' },
                  },
            ],
          }
        : feature === 'assistant'
          ? {
              role: 'assistant',
              // 🔴 句子里**只有**从请求体真实派生的数（`toolStep`）。
              // 桩不许编造业务事实：一旦它说"你有 3 条任务"，那条断言就再也不证明任何事了。
              content: `假端点收到 ${String(toolStep)} 条工具结果。`,
            }
          : { role: 'assistant', content: respond(feature, user) };

    const responseBody = JSON.stringify({
      id: 'stub',
      object: 'chat.completion',
      model: parsed?.model ?? 'stub',
      choices: [
        {
          index: 0,
          message,
          finish_reason: message.tool_calls === undefined ? 'stop' : 'tool_calls',
        },
      ],
      usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
    });
    /**
     * 真按 SSE 回：`content-type: text/event-stream`，一帧一个 `data: {...}`，
     * 最后 `data: [DONE]`。
     *
     * 🔴 形状必须与 OpenAI 兼容流一致：文本走 `delta.content`，工具调用走
     * `delta.tool_calls[{index,id,function:{name,arguments}}]`。
     * 只回 `message`（非流式那种）会让客户端按 SSE 读到零帧 ——
     * 于是这条用例测的是"退化路径"，而不是流式本身（本仓库对"桩的 bug"有账）。
     *
     * ⚠️ 文本刻意切成**两片**：一片就够测"能收到"，两片才测得到"增量拼接"。
     */
    const streamFinish = () => {
      if (res.writableEnded) return;
      res.writeHead(200, {
        ...cors,
        'content-type': 'text/event-stream',
        'cache-control': 'no-cache',
        connection: 'keep-alive',
      });
      const frames = [];
      if (Array.isArray(message.tool_calls)) {
        message.tool_calls.forEach((call, index) => {
          frames.push({
            choices: [
              {
                index: 0,
                delta: {
                  tool_calls: [
                    {
                      index,
                      id: call.id,
                      type: 'function',
                      function: { name: call.function.name, arguments: call.function.arguments },
                    },
                  ],
                },
              },
            ],
          });
        });
      } else {
        const text = String(message.content ?? '');
        const middle = Math.max(1, Math.floor(text.length / 2));
        for (const part of [text.slice(0, middle), text.slice(middle)]) {
          if (part === '') continue;
          frames.push({ choices: [{ index: 0, delta: { content: part } }] });
        }
      }
      frames.push({
        choices: [
          {
            index: 0,
            delta: {},
            finish_reason: Array.isArray(message.tool_calls) ? 'tool_calls' : 'stop',
          },
        ],
      });

      let next = 0;
      let held = false;
      const tick = () => {
        const frame = frames[next];
        next += 1;
        if (frame === undefined) {
          res.write('data: [DONE]\n\n');
          res.end();
          return;
        }
        res.write(`data: ${JSON.stringify(frame)}\n\n`);
        const isContent = frame.choices?.[0]?.delta?.content !== undefined;
        // 第一片正文之后停住（只停一次），等测试放开 —— 见 `streamHold` 的注释。
        if (streamHold && !held && isContent && frames[next] !== undefined) {
          held = true;
          heldStreamSteps.push(() => setTimeout(tick, 20));
          return;
        }
        setTimeout(tick, 20);
      };
      tick();
    };

    const finish = () => {
      if (res.writableEnded) return;
      if (streamMode && parsed?.stream === true) {
        streamFinish();
        return;
      }
      res.writeHead(200, { ...cors, 'content-type': 'application/json' });
      res.end(responseBody);
    };
    if (barrierHeld) heldResponses.push(finish);
    else finish();
  });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`假端点已就绪： http://127.0.0.1:${String(PORT)}/v1`);
});
