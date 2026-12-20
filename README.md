# 虚式「茈」 · LIMITLESS

手機鏡頭手勢特效網站。

網站：https://chiyyaa.github.io/hollow-purple/

## 操作

1. 用手機 Chrome 或 Safari 開啟網站，按「開啟鏡頭」並允許相機。
2. 單手伸出食指產生藍色「蒼」。
3. 再伸出中指，紅色「赫」出現在中指尖。
4. 兩指靠攏維持約半秒，融合成虚式「茈」。
5. 張掌發射，握拳重置。

背景音樂使用 yuki 原影片音軌，包含原影片所有聲音。可調音量或更換音訊。鏡頭影像僅在瀏覽器處理，不上傳。首次啟動需連網載入手部辨識模型。

## 開發

執行 python -m http.server 8173，電腦開啟 http://localhost:8173 。手機相機需 HTTPS，請使用線上網址。

修改 app.js 或 gesture.js 後，執行 node build.mjs 重新產生 runtime.js。GitHub Pages 從 main 分支根目錄自動發布。

錄影依瀏覽器支援輸出 WebM 或 MP4，包含畫面、特效與開啟的音樂，不包含麥克風。手機追蹤與錄影仍需真機確認。

此為同人互動實驗，非官方作品。
