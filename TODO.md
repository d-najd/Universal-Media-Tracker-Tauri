1. finish the public facing handlers ex CreateXHandler exists but XHandler deosn't for all
2. move new/plugin-loader to the old one
3. check for todos and fixme
4. check occurances where weird casts from getMatchingHandlers exist, since no XHandler existed before you had to do long casts
5. bump version in sdk (was in the app)
6. merge

- Move unnecessary stuff from the SDK to the main app (storage)
- Dev mode handling
- Add decorators for common stuff
- Move src/app/plugins/js to public/ as it can be accessed without vite
