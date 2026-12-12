// app.js
import { // Thanks to imports, the file can access the functions from `shared.js`. The import line immediately reveals the file's dependencies.
    renderHeader,
    renderFooter,
    attachAnEventListenerToHeaderBtns
} from './shared.js';

renderHeader('welcome');
renderFooter('welcome');

attachAnEventListenerToHeaderBtns((categoryOfHeaderBtn) => {
    if(categoryOfHeaderBtn === ''){
        window.location.href = 'shop.html';
        return;
    }
    window.location.href = `shop.html?category=${categoryOfHeaderBtn}`;
});