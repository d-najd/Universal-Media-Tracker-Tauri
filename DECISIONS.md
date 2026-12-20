# Document containing important decisions as to why certain stuff is the way it is in case I forget (again)

## Why tauri?

- React Native - Native UI is inconsistent across platforms, it will look different!!!!! import of code is not supported
  so eval must be used which adds complexity, harder to learn for plugin devs and smaller ecosystem
- Electron - Slow, no android support still not good
- Kotlin Multiplatform - Code injection using kotlin is not possible (at-least not on every platform), JavaScript code
  can be added but there are severe limitations and libraries are not maintained for that anymore

## Why is everything a handler?

- Any amount of args, return and config can be easily added and keeping minimal API is easier to handle

## Why use zustand?

- Redux - Not designed for MVVM use case and things that are automatically handled in mobx are not there which
  will read to accidental re-renders or worse,
- Jotai - Zustand seems more mature, smaller, and has smaller api
- Mobx - Big api, Big size, complex

## Why have 2 plugin loaders (from code which persists and plugin which doesn't)

- Because plugins like stremio ones are dynamic and deriving javascript code from that to persist is very difficult if
  not impossible, if there is a way the code one is preferred and the other one will be deprecated

## Why not encode plugins and other data to Base64 or maybe even WASM? it will be faster when storing

- It will be faster but the user won't be able to read the code and Base64 will need to be decoded to js probably so
  don't think it will make much difference, WASM may be good idea in the future BUT hashes must be compared with the
  code of the plugin in case the user decided to manually change it which is lot of complexity right now

## Why force users to bundle code?

- To avoid complexity and reduce app size, the plugins will have to be bundled any way or another anyway since it will
  be far too much complexity

# SDK

## Why not merge all the handler types into one type for better intellisense and use type for determining which is which?

- Typescript needs to determine the type, and the type will be an final type like DecoratorHandler or ScreenHandler which is fine but it also needs to be PublicHandler at the same time, and since PublicHandler has string as type it will resolve to either that or a final type which will defeat the whole purpose, the only workaround may be to have a type without PublicHandler but that adds extra api and has all the mentioned other issues
- Another minor issue extensions of the handler won't work, for example meta and catalog belong to the same sub-type, I.E custom resource and there is no way of that I am aware of that will allow custom sub-types

## Why is type Meta and MetaPreview type not reliable Mime-Type is preferred

- The user of a plugin may incorrectly tag the media so if Mime-Type and the type match then you can use that to get more data in ui

## Why is Meta and MetaPreview separate type

- Meta has lots of fields which exist in MetaPreview but are null since if the data is not defined in the handler, the data can be retrieved from the MetaPreview

## Why multiple id fields in Meta and MetaPreview

- Better flexibility, instead of matching fields which end in \_id or some other odd pattern this seems easier to track

## Why preferred page size instead of strict page size?

- The plugins are responsible for making sure they don't return duplicate data, and the ui will only conclude that it reached end when it gets 0 items from catalog handler, this is because we will have at most 1 more fetch (with 0 items) this way and it will handle items which don't support auto-filling pagination and 1 more fetch shouldn't cause rate limiting issues

## Storage API

## Why id based and directory based storage

- The app must be compatible with all platforms and the storage implementation can be vastly different between platforms, and I want to allow the user to define
  their own storage options in the future. This is the minimum I have found necessary to achieve the necessary flexibility so far

## Why is id-storage based on `provider:id` in a single string

- Wanted to hide complexity for new developers while at the same time supporting apps that have systems for storing id's which use pairs (ex kodi which is Map<string, string> from what I know)
