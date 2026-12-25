# Волна — музыкальный плеер без рекламы

![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=nextdotjs)
![Capacitor](https://img.shields.io/badge/Capacitor-9-119EFF?logo=capacitor&logoColor=white)
![Android 8.0+](https://img.shields.io/badge/Android-8.0%2B-3DDC84?logo=android&logoColor=white)
![Лицензия MIT](https://img.shields.io/badge/%D0%BB%D0%B8%D1%86%D0%B5%D0%BD%D0%B7%D0%B8%D1%8F-MIT-blue)

**Волна** — локальный музыкальный плеер для Android и браузера: без рекламы, без регистрации и без интернета.
Треки добавляются с устройства, хранятся только на нём и никуда не загружаются.

Один и тот же код работает как веб-приложение (PWA) и как нативное Android-приложение, собранное через Capacitor.

## Скриншоты

| Сейчас играет | Эквалайзер | Плейлисты |
| :---: | :---: | :---: |
| ![Экран «Сейчас играет»](docs/screenshots/now-playing.png) | ![Эквалайзер](docs/screenshots/equalizer.png) | ![Плейлисты](docs/screenshots/playlists.png) |

![Очередь воспроизведения на компьютере](docs/screenshots/desktop-queue.png)

![Плейлист на компьютере](docs/screenshots/desktop-playlist.png)

## Возможности

- **Локальная библиотека.** Треки добавляются через выбор файлов (`audio/*`), метаданные и обложки читаются прямо на устройстве.
  Поддерживаются MP3, M4A/M4B/AAC, FLAC, WAV, OGG/Opus.
- **Без рекламы и сети.** Нет аккаунтов, аналитики и серверов: библиотека живёт в IndexedDB браузера или WebView.
- **Плеер.** Play/pause, переход по трекам, перемотка, громкость, случайный порядок, повтор (выкл / все / один),
  сортировка библиотеки (сначала новые, по названию, по исполнителю) и поиск по трекам, исполнителям и альбомам.
- **Эквалайзер.** 5 полос (60 Гц, 230 Гц, 910 Гц, 3.6 кГц, 14 кГц), диапазон ±12 дБ,
  пресеты «Ровный», «Бас», «Вокал», «Рок», «Поп», «Электро» и своя настройка. Настройки сохраняются между запусками.
- **Таймер сна.** Выключение через 5, 10, 15, 30, 45 или 60 минут с плавным затуханием громкости
  или после окончания текущего трека.
- **Плейлисты.** Создание, переименование, удаление и воспроизведение подборок из своих треков.
- **Очередь воспроизведения.** Отдельная вкладка: что играет сейчас, что дальше, переход и удаление треков.
- **Визуализатор.** Спектр трека рисуется по данным `AnalyserNode` в реальном времени.
- **PWA и Android.** Устанавливается как веб-приложение и собирается в APK (debug и release) через Capacitor.

## Установка на Android

Готовый APK лежит в разделе **Releases** (workflow сам собирает его при пуше тега вида `v*`).
Чтобы установить файл вручную:

1. Скачайте `app-debug.apk` на телефон.
2. Разрешите установку из неизвестных источников для файлового менеджера или браузера.
3. Откройте APK и нажмите «Установить».

Через компьютер с `adb`:

```bash
adb install android/app/build/outputs/apk/debug/app-debug.apk
```

> Debug-сборка подписана отладочным ключом и подходит для личного использования.
> Для публикации в Google Play нужна своя release-подпись (см. раздел ниже).

## Запуск в браузере

```bash
pnpm install
pnpm dev
```

Откройте <http://localhost:3000>. В браузере приложение можно установить как PWA — кнопка «Установить» появляется в шапке.

## Сборка Android-приложения

Что нужно: Node.js 20+, pnpm 12, JDK 21, Android SDK с платформой `android-37.0` и build-tools `37.0.0`
(достаточно Android Studio или `sdkmanager` из command-line tools).

```bash
pnpm install

# 1. Статическая сборка веб-бандла и копирование её в Android-проект
pnpm build:android          # BUILD_TARGET=capacitor next build && cap sync android

# 2. Debug APK
pnpm apk:debug              # cd android && ./gradlew assembleDebug
# результат: android/app/build/outputs/apk/debug/app-debug.apk

# 3. Release APK (нужен свой keystore)
cd android && ./gradlew assembleRelease
```

Для release-сборки создайте keystore и укажите его в `android/app/build.gradle`
(или в `~/.gradle/gradle.properties`), не коммитьте ключи в репозиторий.

Иконку и сплэш можно перегенерировать из исходников в `assets/`:

```bash
pnpm exec capacitor-assets generate --android
```

## Автоматическая сборка на GitHub Actions

Workflow [`.github/workflows/ci.yml`](.github/workflows/ci.yml) запускается на push, pull request и вручную:

- **web** — установка зависимостей, проверка типов (`tsc --noEmit`) и `next build`;
- **android** — статическая сборка, `cap sync`, `gradlew assembleDebug` и загрузка APK как артефакта;
- при пуше тега `v*` собранный APK прикрепляется к GitHub Release.

Чтобы выпустить релиз:

```bash
git tag v1.1.0
git push origin v1.1.0
```

## Структура проекта

```
app/                      Next.js App Router: layout, page, globals.css, manifest PWA
components/               UI плеера: библиотека, очередь, плейлисты, эквалайзер, таймер сна, визуализатор
hooks/use-player.ts       Состояние и логика воспроизведения, Web Audio API, сохранение предпочтений
hooks/use-cover.ts        Кэш обложек треков
lib/eq.ts                 Полосы и пресеты эквалайзера
lib/library-db.ts         IndexedDB: треки, плейлисты, настройки
lib/track-meta.ts         Разбор аудиофайлов и метаданных (music-metadata)
assets/                   Исходники иконки и сплэша для @capacitor/assets
android/                  Нативный проект Capacitor (Gradle, ресурсы, манифест)
public/                   Иконки PWA, service worker, изображения
docs/screenshots/         Скриншоты для README
```

## Как это устроено

- Звук воспроизводится через `<audio>` с `URL.createObjectURL`, а обработка идёт в Web Audio API:
  пять `BiquadFilterNode` (low-shelf / peaking / high-shelf) по полосам эквалайзера и `AnalyserNode` для визуализатора.
- Библиотека хранится в IndexedDB (база `volna`): сами аудиофайлы — как `Blob`, плейлисты и настройки — отдельными сторами.
  Обложки кэшируются в памяти.
- Интерфейс — Next.js 16 + React 19 + Tailwind CSS 4, шрифты Unbounded и Golos Text.
- Android-обёртка — Capacitor 9: приложение собирается как статический экспорт (`BUILD_TARGET=capacitor`) и упаковывается в WebView.

## Приватность

Приложение не отправляет данные в сеть: нет аккаунтов, рекламы, телеметрии и внешних запросов.
Все треки, плейлисты и настройки остаются на устройстве пользователя и удаляются вместе с данными приложения.

## Лицензия

[MIT](LICENSE)
