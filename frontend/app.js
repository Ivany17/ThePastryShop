// app.js
import {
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