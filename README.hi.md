# OpenDM

[English](README.md) | [हिन्दी](README.hi.md)

ओपन-सोर्स Instagram और Facebook comment-to-DM ऑटोमेशन। कोई आपकी पोस्ट पर
कीवर्ड कमेंट करता है, उसे DM मिलता है - follow-up flows, ask-to-follow,
opt-out handling और link tracking पहले से शामिल हैं।

अपने खुद के Meta ऐप के साथ इसे मुफ़्त में self-host करें, या अगर आप
infrastructure चलाना या Meta App Review का इंतज़ार नहीं करना चाहते तो
[opendm.in](https://opendm.in) पर hosted संस्करण इस्तेमाल करें।

Harshith Gangone के open-autoDM (MIT) पर बना - यह repo वही open core है जो
hosted OpenDM सेवा को चलाता है, और हमारे engine सुधार वापस दिए गए हैं।

![OpenDM comment-to-DM flow](docs/assets/demo.gif)

## विशेषताएँ

- **Instagram और Facebook Pages के लिए Comment-to-DM**: keyword triggers
  (exact, contains, wildcard), public replies, private-reply opening DMs
- **DM और story-reply automations**, postback-button flows, देरी से जाने वाले
  follow-up messages
- लिंक देने से पहले **Ask-to-follow** gate
- **Opt-out handling**: opt out करने वाले recipients अपने-आप suppressed हो जाते हैं
- **Link tracking**: भेजे गए लिंक `/r/<code>` redirects में बदले जाते हैं,
  click counts के साथ
- **Rate-limit aware**: retries, dedup, per-account pacing वाली job queue और एक
  circuit breaker जो Meta policy blocks पर sends रोक देता है
- अगर आप टीम के लिए चलाते हैं तो member roles के साथ **Workspaces**
- Tokens और आपका Meta app secret आपके ही database में **AES-256-GCM encrypted**
  रहते हैं। कुछ भी आपके infrastructure से बाहर नहीं जाता।
- [Example automations](docs/AUTOMATION_EXAMPLES.md): free guides, giveaways,
  discount codes, webinar registrations, story-reply resources और DM keyword
  menus के तैयार उदाहरण।

## Quickstart (self-host, ~30 मिनट)

आपको चाहिए: एक Supabase project (मुफ़्त), एक deployment (Vercel या Cloudflare,
मुफ़्त), और आपका अपना Meta developer app (मुफ़्त)। आपका Instagram account
Business या Creator होना चाहिए।

पूरी गाइड: [docs/SELF_HOSTING.md](docs/SELF_HOSTING.md)। छोटा संस्करण:

```bash
git clone <this-repo-url> && cd opendm
npm install
cp .env.example .env.local   # fill in Supabase keys + generated secrets
# create the schema: paste supabase/migrations/20260101000001_core_schema.sql
# into your Supabase SQL editor, or `supabase db push`
npm run dev
```

फिर ऐप खोलें, अपना account बनाएँ, और **Setup Wizard** चलाएँ - यह आपको Meta
app, webhook और OAuth की सेटिंग से गुज़ारता है, और वह SQL snippet देता है जो
background job engine शेड्यूल करता है।

> **पहली deploy के तुरंत बाद, URL शेयर करने से पहले Setup Wizard पूरा करें।**
> जब तक setup पूरा नहीं होता, पहला authenticated user instance पर दावा कर
> सकता है।

## Meta के बिना टेस्ट करें

पहले से ज़रूरी: यह बिना सेटिंग का demo नहीं है - पहले ऐप Supabase के साथ
चलना चाहिए, Setup Wizard पूरा होना चाहिए (वही app secret सिम्युलेटर के हस्ताक्षर
के लिए सेव करता है), और एक connected Instagram account होना चाहिए। जब वह सब
तैयार हो, mock sends के साथ चलाएँ और एक signed fake webhook भेजें। Production
में `MOCK_META` कभी सेट न करें - वहाँ इसे नज़रअंदाज़ किया जाता है, जब तक
`MOCK_META_ALLOW_PROD=1` भी सेट न हो।

```bash
MOCK_META=1 npm run dev

# in another terminal — secret = the Instagram app secret saved in the
# Setup Wizard, account id = instagram_user_id of a connected account
META_APP_SECRET=... IG_ACCOUNT_ID=... npm run simulate -- comment "LINK"
META_APP_SECRET=... IG_ACCOUNT_ID=... npm run simulate -- dm "hello"
```

Server log में queued job और
`[MOCK_META] would call Meta Graph API` लाइन दिखती है, उस DM के साथ जो भेजा
जाता। किसी bug को दोहराने या fix बनाने का यह सबसे तेज़ तरीका है।

## Self-host vs hosted

| | Self-host (यह repo) | Hosted ([opendm.in](https://opendm.in)) |
|---|---|---|
| कीमत | मुफ़्त | Free tier + paid plans |
| Meta app | आपका अपना; जनता तक पहुँचाने के लिए App Review ज़रूरी | पहले से approved |
| सेटअप | ~30 मिनट (Supabase + deploy + Meta) | साइन अप करें और जोड़ें |
| AI Studio, cross-posting, analytics | शामिल नहीं | शामिल |
| सहायता | GitHub issues/discussions | शामिल |

## Development

```bash
npm install
npm run dev          # local app
npm run typecheck    # tsc --noEmit
npm test             # vitest suite
```

योगदान कैसे करें के लिए [CONTRIBUTING.md](CONTRIBUTING.md) देखें, और
end-to-end जाँच के लिए [docs/TESTING.md](docs/TESTING.md)।

## License and trademark

कोड [MIT](LICENSE) है, जिसमें open-autoDM का मूल copyright notice भी शामिल है -
इसे forks में रखें। **OpenDM नाम और logo hosted सेवा के मालिक के trademarks**
हैं; forks को rebrand करना होगा और किसी भी तरह समर्थन का दावा नहीं करना चाहिए।
