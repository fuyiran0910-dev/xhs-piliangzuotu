# 小红书图片制作工具

这是从上传草稿箱工作流中拆分出来的图片制作工具项目，可作为 Vercel 部署目录。

## 本地运行

```bash
npm run dev
```

打开 `http://127.0.0.1:4173/`。

## 环境变量

图片生成接口使用火山 Ark/Seedream：

```env
ARK_API_KEY=
ARK_IMAGE_MODEL=doubao-seedream-5-0-260128
ARK_IMAGE_ENDPOINT=https://ark.cn-beijing.volces.com/api/v3/images/generations
```

`SOFFICE_PATH` 只用于本地 Word/PPT 转 PDF。Vercel 环境通常没有本地 LibreOffice，部署后该功能可能需要另行改造。
