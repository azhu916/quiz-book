# 刷题本

电脑上补充题库，手机上刷题的小网站。全部是四选一选择题，支持日语单词（自动标注平假名）、语法填空和任何科目的选择题。

- **通用题库**：`decks/general/`，长期积累
- **专项训练**：`decks/special/`，考前突击，可以建很多个
- 答题进度保存在手机浏览器里，错题会按间隔复习自动安排；设置里可以导出 / 导入备份
- 像素风小屋养猫：答题赚猫条、零食、冻干，答题时偶尔有猫来访，喂食有概率驯服带回家

## 怎么加题

看 [AGENTS.md](AGENTS.md)。也可以直接跟 Claude / Codex 说“把这些单词加进日语题库”“新建一个××考试的专项题库”。

改完后检查并提交：

```
node tools/validate.mjs
git add -A && git commit -m "add questions" && git push
```

GitHub Pages 自动部署，手机上重新打开网页就能看到新题。

## 手机上使用

用手机浏览器打开网址 → iPhone：Safari 分享按钮 →「添加到主屏幕」；Android：Chrome 菜单 →「添加到主屏幕」。

## 本地预览

```
npx serve .
```
