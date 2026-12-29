# ChartSense Pro — AI Trading Analyst (iPhone X / iOS 16 PWA)

আইফোন এক্স (iOS 16) ও ডেস্কটপের জন্য তৈরি পূর্ণাঙ্গ এআই ট্রেডিং বিশ্লেষণ বট। এতে চার্টের ছবি/স্ক্রিনশট আপলোড, ক্যামেরা স্ক্যান, ডেস্কটপ লাইভ স্ক্রিন শেয়ার, গুগল সার্চ ভিত্তিক লাইভ মার্কেট নিউজ, বাংলা ট্রেডিং মেন্টর চ্যাট এবং অফলাইন পজিশন সাইজ ক্যালকুলেটর রয়েছে।

> **জরুরি নোট:** সাধারণ **GitHub Pages** শুধু স্ট্যাটিক HTML/JS ফাইল চালায়। এই অ্যাপের এআই বিশ্লেষণ সার্ভার-সাইড Express ব্যাকএন্ড (`server.ts`) দিয়ে চলে যাতে আপনার `GEMINI_API_KEY` নিরাপদ থাকে। তাই GitHub থেকে চালাতে নিচের যেকোনো একটি উপায় ব্যবহার করুন।

---

## ১. GitHub Codespaces-এ সরাসরি চালান (সবচেয়ে সহজ)

1. আপনার GitHub রিপোজিটরিতে **Settings → Secrets and variables → Codespaces**-এ গিয়ে নতুন সিক্রেট যোগ করুন:
   - Name: `GEMINI_API_KEY`
   - Value: আপনার Gemini API Key
2. রিপোজিটরির উপরে **Code → Codespaces → Create codespace on main** ক্লিক করুন।
3. টার্মিনালে চালান:
   ```bash
   npm run dev
   ```
4. পোর্ট `3000` ওপেন হলে দেওয়া লিংকটি **iPhone X Safari**-তে খুলুন এবং **Share → Add to Home Screen** দিয়ে অ্যাপ হিসেবে ইনস্টল করুন।

---

## ২. GitHub থেকে ২৪/৭ লাইভ হোস্ট করুন (Render / Railway)

### Render (Blueprint সহ প্রস্তুত)
1. [render.com](https://render.com)-এ লগইন করে **New → Blueprint** সিলেক্ট করুন।
2. আপনার GitHub রিপোজিটরিটি সিলেক্ট করুন (`render.yaml` স্বয়ংক্রিয়ভাবে সেটিংস নিয়ে নেবে)।
3. `GEMINI_API_KEY` বসিয়ে **Deploy** দিন।
4. লাইভ `https://...onrender.com` লিংকটি **iPhone X Safari**-তে খুলে **Share → Add to Home Screen** করুন।

### নিজের কম্পিউটার / VPS-এ চালানো
```bash
git clone <your-repo-url>
cd <your-repo-folder>
cp .env.example .env
# .env ফাইলে GEMINI_API_KEY বসান
npm install
npm run build
NODE_ENV=production npm start
```

ডেভেলপমেন্ট মোডে চালাতে:
```bash
npm run dev
```

---

## iPhone X (iOS 16) ব্যবহারের টিপস
- অ্যাপল iOS 16 Safari-তে সরাসরি লাইভ স্ক্রিন শেয়ার ব্লক রাখে।
- তাই চার্ট দেখাতে **Side Button + Volume Up** চেপে স্ক্রিনশট নিয়ে আপলোড করুন, অথবা অন্য ডিভাইসের চার্ট হলে **ক্যামেরা** ট্যাব ব্যবহার করুন।
- **রিস্ক ক্যালকুলেটর** এবং **সেভড জার্নাল** সম্পূর্ণ অফলাইনে কাজ করে।

## সতর্কতা
এই অ্যাপের সকল বিশ্লেষণ শুধুমাত্র শিক্ষামূলক ও সহায়ক তথ্যের জন্য। ট্রেডিংয়ে লাভের কোনো নিশ্চয়তা নেই; নিজ দায়িত্বে ও সঠিক রিস্ক ম্যানেজমেন্ট মেনে ট্রেড করুন।
