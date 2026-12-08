# 刷题本

刷几道日语题，顺便养只猫。刷题本是一个手机和电脑都能用的免费网页小工具，打开就能玩。

**[打开刷题本](https://azhu916.github.io/quiz-book/)** · [更新日志](https://azhu916.github.io/quiz-book/#/changelog)

## 可以怎么玩

- **刷题**：内置平假名、片假名、日语核心词汇和 N3 语法。可以智能复习、随机练习或重做错题。
- **用自己的题库**：在「设置 → 下载题库模板」拿到 JSON 示例，填好后到「开始学习 → 我的题库」导入。支持日语词汇和通用四选一，也可以按题库选择日语、英语或西班牙语朗读。
- **养猫和布置小屋**：答题赚金币，完成练习拿猫零食。答题时遇到来访的猫，可以喂它并尝试带回家。金币还能买家具、换小屋。
- **听背景音乐**：在「设置」里开启《Smooth Lovin》，也可以拖动滑块调节音量。音乐默认关闭。

题库和进度保存在使用的浏览器里。换设备时，可以在「设置」导出备份，再到新设备导入。手机浏览器也可以把刷题本添加到主屏幕。

如果你觉得有用，欢迎登录 GitHub，在 [仓库首页](https://github.com/azhu916/quiz-book) 点一下 **Star** ⭐。

## 本地开发

用 `npx serve .` 启动预览。维护内置题库时，参考 [题库编写说明](AGENTS.md)，并运行 `node tools/validate.mjs` 检查。

背景音乐《Smooth Lovin》由 Kevin MacLeod 创作，使用 [Wikimedia Commons 音源](https://commons.wikimedia.org/wiki/File:Smooth_Lovin_(ISRC_USUAN1700077).mp3)，许可为 [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)。
