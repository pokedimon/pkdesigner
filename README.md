# PKDesigner 0.5

Визуальный редактор с изменяемыми панелями, светлой и тёмной темой и командной палитрой Ctrl+K.

Перетаскивайте слои, изменяйте размеры на холсте и объединяйте выделенные элементы через Ctrl+G. Изменения сохраняются в IndexedDB этого браузера.

Редактируйте Flexbox, Grid, состояния элементов, шрифты, фоновые слои и эффекты на панели Design.

Задайте собственные точки перелома через меню ширины. Базовые стили задаются на ширине 1440 px.

## Запуск

Используйте Node.js 24 и npm. В корне репозитория выполните

```sh
npm install --no-package-lock
npm run dev
```

Команда `npm run gen-tw` обновляет стили Tailwind в режиме наблюдения. Для оболочки редактора используется также `src/css/editor.css`. При изменении компонентов пересоберите `src/css/output.css` через `npx tailwindcss -i src/css/input.css -o src/css/output.css --minify`.

## Проверки

```sh
npm run build
npm run lint
npm test
npm run test:e2e
```

Playwright использует системный Chromium из `/usr/bin/chromium`, если он установлен. Иначе предварительно выполните `npx playwright install chromium`. Проверки запускаются с отдельными профилями браузера.

## Фотографии демонстрационного проекта

Фотографии из Unsplash включены локально по [лицензии Unsplash](https://unsplash.com/license). Исходники — [озеро](https://images.unsplash.com/photo-1470770841072-f978cf4d019e), [долина](https://images.unsplash.com/photo-1472396961693-142e6e269027), [берег](https://images.unsplash.com/photo-1473116763249-2faaef81ccda), [горы](https://images.unsplash.com/photo-1464822759023-fed622ff2c3b), [тропа](https://images.unsplash.com/photo-1551632811-561732d1e306).
