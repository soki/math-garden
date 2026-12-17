# 数学小花园 · Math Garden

面向约 6 岁孩子的中文加减法练习应用。随机出题、数字键盘 / 选择作答、可操作的十格框提示、表情反馈、补做与复习、A4 练习纸打印。

[打开数学小花园](https://soki.github.io/math-garden/) · [查看平板和手机效果](docs/ui-gallery.md) · [验收记录](docs/acceptance.md)

点「开始玩」直接进入默认的 10 以内混合练习，共 15 题。有未完成的练习时点「继续玩」。家长区位于首页和花园左上角，练习中点暂停也能进入。

## 本地运行

需要 Node.js 24 或更新版本。

```sh
npm ci
npm run dev
```

```sh
npm test
npm run build
npm run preview
```

运行浏览器检查时，先安装所需浏览器。测试使用独立浏览器环境和本地构建，不会修改个人浏览器中的练习记录。

```sh
npx playwright install chromium webkit
npm run test:browser
node --experimental-strip-types tests/browser.mjs --webkit
```

Chromium 截图和 PDF 保存在 `artifacts/ui/`，WebKit 截图保存在 `artifacts/webkit/`。WebKit 测试检查打印预览，PDF 生成在 Chromium 中验证。

## 练习规则

- 小种子：5 以内；小花苗：10 以内。
- 小花园：20 以内，不进位、不退位。
- 小挑战：20 以内，每种运算至少包含 3 道进位或退位题。
- 每轮 15 / 20 题，支持加法、减法或混合；同轮无相同题目，尽量避免加数交换。
- 小范围题池不足以避开交换加数时给出提示，不进行无限重试。
- 输入或点选后自动判断，无需手动检查。两位数输入第一位时继续等待，不以超时计错。
- 答对后小兔庆祝并显示绿勾。答错时小兔歪头，答案框变红并显示居中叉号。下次输入直接替换错误值。可以一直重试，连续答错只突出小兔帮忙入口，不公布答案。也可主动跳过。
- 点「帮帮我」在算式下方展开教具，保留输入和键盘。加法先合并两篮草莓再点数；减法由孩子拿走指定数量，再点数剩余草莓。不会自动计数或填入结果；数数标签与语音只跟随孩子的点击。
- 每五题一盆花，独立答对和使用提示后答对都浇一滴水。家长区可单独查看原轮和复习的记录、答案。独立完成、借助提示完成、跳过分别记录，跳过不计答对。
- 对错提示、读题和草莓点数使用提前生成的 Gemini 录音，右上角喇叭统一控制。数字与运算词组合读出随机题目，快速点击会取消旧语音；静音时仍可看图完成操作。
- 自动读题、自动下一题默认开启，家长可分别关闭。读题时按录音进度高亮，孩子随时可以开始输入。正确后约 0.9 秒可手动继续，普通题约 1.5 秒、开花约 2.2 秒自动前进。暂停、切后台或打印后，已答对的题等手动继续。
- 复习先补跳过题，再练首次答错或求助过的题。每道原题只贡献一滴水。复习不改写原轮统计，可以中途退出。

## 打印

从家长区按设置出新卷，或打印本轮原卷、复习卷。预览、打印与单独答案页共用固定题目；点击「换一套题」才重新生成。

推荐 A4 竖向、100% 缩放，关闭浏览器页眉页脚。每页 15 / 20 题，可额外打印一页答案。浏览器提供的「保存为 PDF」和移动端打印入口因设备而异。

## 发布到 GitHub Pages

仓库：https://github.com/soki/math-garden

1. 在仓库 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**。
2. 推送到 `main` 或手动运行 **Deploy Math Garden to GitHub Pages** 工作流。
3. 工作流依次执行 `npm ci`、测试、类型检查和构建，再发布 `dist/`。
4. 预期网址：https://soki.github.io/math-garden/

Vite 使用相对资源路径，可部署到仓库子路径；页面不使用 History 路由。

## 结构

- `src/questions.ts`：有限题池、难度过滤、抽题配比、选项。
- `src/session.ts`：尝试次数、跳过、进度和结果统计；旧版自动公布答案的记录按跳过恢复，不算孩子答对。
- `src/hints.ts`：草莓合并、拿走和点击计数的规则。
- `src/main.ts` 与 `src/advance.ts` 处理输入、切题、暂停和本地保存。
- `src/progress.ts` 管理草稿和复习关联，按原题索引计算花盆成长。
- `src/view.ts` 与 `src/style.css` 实现儿童页面、动效和响应式布局。
- `src/parents.ts` 与 `src/parents.css` 负责家长设置、记录和 A4 打印。
- `src/sound.ts`：Web Audio 提示音与可取消的录音播放。
- `src/voice.ts`：随机题目与提示文本的录音片段映射。
- `public/audio/gemini/`：Gemini 生成的 WAV 录音及来源清单。
- `src/art.ts`：本项目绘制的 SVG 小花园与图标。
- `tests/questions.test.ts`：出题和测验状态的自动检查。
- `tests/hints.test.ts`：提示操作、去重计数和数量边界的自动检查。

## 数据与兼容性

无需账号。页面使用本地打包的 Nunito 数字字体、原创矢量图标、花园插画与静态录音。练习设置、按题草稿、本轮和关联复习保存在本浏览器 localStorage 的 `math-garden-v1` 中。姓名仅存在打印预览的内存中，不写入本地存储，也不上传。存储不可用时仍可练习。

按浏览器可用宽高布局，支持横竖屏切换。安卓平板 / iPad 实机触摸与打印、实体打印机输出、儿童试用仍需实际验收。浏览器视口模拟仅验证布局，不能替代设备验收。

## Gemini 语音生成

网页不使用浏览器系统朗读，也不在线调用 Gemini。42 个可复用录音由 `gemini-3.8-flash-tts` 生成，统一使用 Sulafat 声音、温柔清晰的普通话；包括 0–20、运算词、数数指令和鼓励语。

密钥仅通过本地环境变量 `GEMINI_API_KEY` 提供。不要使用 `VITE_` 前缀，不要写入网页、仓库或 GitHub Pages；CI 仅构建已生成的静态录音，不需要密钥。

```sh
npm run generate:voice
# 仅补生成指定录音；已存在的录音会跳过，避免重复请求。
python3 tools/generate_voice.py --only correct
# 定向重生成一条已有录音
python3 tools/generate_voice.py --only correct --replace
```

生成脚本使用 Python 标准库，经 Gemini Interactions REST API 请求完整 WAV，裁去首尾空白并统一峰值。生成会消耗配置密钥所属项目的 API 配额。`manifest.json` 记录模型、声音、风格和逐条文本。语音按需加载，随机题目由数字和运算词拼接，不生成或朗读答案。

参考：[Google Gemini TTS 文档](https://ai.google.dev/gemini-api/docs/speech-generation)。
