# Video Delivery Portal

Client को एक private link भेजो → वो पूरा edited video (watermarked, continuous,
बिना किसी cut के) review कर सकता है → payment होते ही वही page automatically
clean, watermark-free final video unlock कर देता है।

## कैसे काम करता है

1. हर client के लिए एक entry `data/projects.json` में होती है — client का नाम,
   amount, preview video link, final (clean) video link।
2. Client को भेजने वाला link: `https://yoursite.netlify.app/p/<project-id>`
3. उस page पर पूरा preview video continuously चलता है, ऊपर एक moving watermark
   रहता है, और amount due + "Pay Now" button दिखता है।
4. "Pay Now" दबाते ही Razorpay checkout खुलता है (UPI / card / netbanking)।
5. Payment होने पर backend (Netlify Function) signature verify करता है और उस
   project को "paid" mark कर देता है।
6. Page अपने आप watermark-free "Final Copy" state में बदल जाता है, download
   button के साथ।

## Deploy करने के लिए (Netlify)

1. इस folder को एक GitHub repo में push करो।
2. [netlify.com](https://netlify.com) पर जाकर "Add new site" → "Import an
   existing project" → अपना repo चुनो। Build settings auto-detect हो जाएंगी
   (publish dir: `public`, functions dir: `netlify/functions`)।
3. Site settings → Environment variables में ये दो add करो:
   - `RAZORPAY_KEY_ID`
   - `RAZORPAY_KEY_SECRET`
   (ये तुम्हें Razorpay dashboard → Settings → API Keys से मिलेंगी। Live keys
   use करने से पहले test mode में एक बार पूरा flow check कर लेना।)
4. Deploy होते ही तुम्हारी site live हो जाएगी: `https://<your-site>.netlify.app`

## नया client add करना

`data/projects.json` में एक नई entry डालो:

```json
"client-ka-id": {
  "clientName": "Client Name",
  "amountInPaise": 500000,
  "currency": "INR",
  "previewVideoUrl": "https://link-to-watermarked-preview.mp4",
  "finalVideoUrl": "https://link-to-clean-final-file.mp4",
  "projectTitle": "Project Title"
}
```

(`amountInPaise`: ₹5000 के लिए 500000 डालना — पैसे paise में होते हैं)

फिर commit + push करो। (अभी ये Netlify project GitHub से continuous-deploy के लिए link नहीं है, तो push करने के बाद Netlify dashboard में जाकर manually "Trigger deploy" करना होगा, या अपने editor से कहो वो redeploy कर दे।) Client को भेजो:
`https://yoursite.netlify.app/p/client-ka-id`

## Preview video कैसे बनाएं (watermark + low-res)

अपने editing software से export करते वक्त:
- Resolution: 480p-720p (compressed)
- एक transparent text overlay (studio name / phone number) डाल दो

ffmpeg से भी watermark डाला जा सकता है:
```
ffmpeg -i final.mp4 -vf "drawtext=text='PREVIEW - Not for distribution':fontcolor=white@0.6:fontsize=36:x=(w-text_w)/2:y=h-100" -vf scale=854:480 preview.mp4
```

## Demo

`public/assets/sample-preview.mp4` एक sample video है, aur `demo123` project
पहले से `data/projects.json` में मौजूद है। Deploy करने के बाद
`https://yoursite.netlify.app/p/demo123` खोलकर पूरा flow खुद test कर सकते हो
(Razorpay test mode keys के साथ)।

## Payment gateway fee के बारे में

Razorpay/PhonePe/Cashfree — कोई भी gateway बिना transaction fee के नहीं चलता
(आमतौर पर ~2%, UPI पर कभी-कभी कम)। पैसा सीधे तुम्हारे bank account में
settle होता है, fee अपने आप कट जाती है — तुम्हें manually कुछ नहीं करना
पड़ता।
