# Ujian eczanePOS (Firebase Emulator — tidak menyentuh projek sebenar)
```bash
cd tests && npm i firebase-tools@13 firebase@10.14.1 @firebase/rules-unit-testing@3 playwright
cp ../firestore.rules . && echo '{"firestore":{"rules":"firestore.rules"},"emulators":{"auth":{"port":9099},"firestore":{"port":8080},"ui":{"enabled":false},"singleProjectMode":true}}' > firebase.json
npx firebase emulators:start --only auth,firestore --project demo-ecz &
node rules.test.mjs                                   # Security Rules
mkdir -p www shots && (cd www && python3 -m http.server 5555 &) && node e2e.mjs shots   # browser hujung-ke-hujung
```
