// shop.js
import { // Thanks to imports, the file can access the functions and variables from `shared.js`. The import line immediately reveals the file's dependencies.
    renderHeader,
    renderFooter,
    serverAddress,
    somethingWentWrongPhrase,
    findProductById,
    showToastMessage,
    capitalizeEachWord,
    returnPriceWithTwoDecimalPlaces,
    showErrorMessage,
    escapeHTML,
    attachAnEventListenerToHeaderBtns,
    sortFromNewToOld,
    returnTheProductsOfThePage,
    renderThePageBtns,
    attachAnEventListenerToPageBtns,
    filterByName,
    filterByCategory,
    returnTheNumberOfTheExistingPage
} from './shared.js';
import {
    loadProductsInTheCart,
    launchTheCart
} from './cart.js';

const queryString = window.location.search; // Get the `queryString`, the part of the address starting from `?`, including it.
const params = new URLSearchParams(queryString); // Make an object from the `queryString` to read the value of the `category` parameter.
const categoryParam = params.get('category'); // Retrieve the value of the `category` parameter from the address (or `null` if the parameter is missing), so that the shop immediately displays products from only that category.
const shopProductsContainer = document.getElementById('products-container');
const errorLoadingProductsPhrase = `We couldn't load the products. Please try again later.`;
let listOfShopProducts;
let currentShopProductsByCategory; // Stores the current list of products of the chosen category, or all products if no category is chosen.
let numberOfTheCurrentPage = 1;
let chosenCategory = categoryParam?.toLowerCase();

renderHeader('shop');
renderFooter('shop');

const searchShopProducts = document.getElementById('search-products');

launchTheCart();

searchShopProducts.addEventListener('input', () => {
    numberOfTheCurrentPage = 1;
    filterAndRenderByName();
});

document.addEventListener('visibilitychange', () => { // Updates the product list and cart when returning to the tab.
    if(document.visibilityState === 'visible'){
        loadShopProducts();
        loadProductsInTheCart();
    }
});

attachAnEventListenerToHeaderBtns((categoryOfHeaderBtn) => {
    numberOfTheCurrentPage = 1;
    searchShopProducts.value = '';
    chosenCategory = categoryOfHeaderBtn;
    showProductsOfChosenCategory();
});

attachAnEventListenerToPageBtns((pageNumber) => {
    numberOfTheCurrentPage = pageNumber;
    filterAndRenderByName();
});

// Filters products by name, corrects the current page number if it no longer exists, shows products on the current page, and renders the page buttons.
function filterAndRenderByName(){
    if(!currentShopProductsByCategory){ // If the list of products fails to load for any reason, the `return` prevents `.filter` from being called on `undefined`.
        return;
    }
    const filteredByName = filterByName(currentShopProductsByCategory, searchShopProducts.value);
    numberOfTheCurrentPage = returnTheNumberOfTheExistingPage(filteredByName, numberOfTheCurrentPage);
    const currentListOfProductsOnTheSpecificPage = returnTheProductsOfThePage(filteredByName, numberOfTheCurrentPage);
    renderShopProducts(currentListOfProductsOnTheSpecificPage);
    renderThePageBtns(filteredByName);
}

function showCurrentListOfProducts(currentListOfProducts){
    currentShopProductsByCategory = sortFromNewToOld(currentListOfProducts); // The sorted list is stored here so that search filters it and keeps the newest-first order.
    filterAndRenderByName();
}

// Shows the products of the chosen category, or all products if no category is chosen.
function showProductsOfChosenCategory(){
    if(!listOfShopProducts){
        return;
    }
    const productsToShow = chosenCategory ? filterByCategory(listOfShopProducts, chosenCategory) : listOfShopProducts;
    showCurrentListOfProducts(productsToShow);
}

async function addProductToTheCart(addBtn){
    const productToAdd = findProductById(listOfShopProducts, addBtn);
    if(productToAdd === undefined){ // If `productToAdd` is not found in the list, the function returns before the request is made; this prevents further operations with `undefined` and avoids showing the user an incorrect error.
        return;
    }
    const nameOfTheProduct = capitalizeEachWord(productToAdd.name);
    try {
        const postResponse = await fetch(`${serverAddress}/api/cart/${addBtn.dataset.id}`, { method: 'POST' }); // Add the product to the cart on the server.
        loadProductsInTheCart(); // Reload the cart from `cart.js` after any reply from the server, successful or not, so that the cart on the screen always matches the server data.
        if(postResponse.ok){
            showToastMessage(`${nameOfTheProduct} added successfully to the cart`);
        } else {
            showErrorMessage(`${nameOfTheProduct} was not added to the cart`, `Failed to add the product to the cart. The server returned an error with ${postResponse.status}`);
        }
    } catch (error){
        showErrorMessage(somethingWentWrongPhrase, error);
    }
}

shopProductsContainer.addEventListener('click', (event) => { // A single event handler on a persistent container works for all buttons, even those created later, so it doesn't need to be re-attached after every re-render of the container.
    const addBtn = event.target.closest('.add-btn');
    if(addBtn === null){
        return;
    }
    addProductToTheCart(addBtn);
});

async function loadShopProducts(){
    try {
        const getResponse = await fetch(`${serverAddress}/api/products`);
        if(!getResponse.ok){ // An unreachable server is handled by `catch`, so a server error response is stopped here before it is read as a list.
            shopProductsContainer.innerHTML = errorLoadingProductsPhrase;
            console.error(`Failed to load the products. The server returned an error with ${getResponse.status}`);
            renderThePageBtns([]);
            return;
        }
        listOfShopProducts = await getResponse.json();
        showProductsOfChosenCategory();
    } catch (error){
        shopProductsContainer.innerHTML = errorLoadingProductsPhrase;
        console.error(error); // Output the actual cause of the error to the console for the developer.
        renderThePageBtns([]);
    }
}

function renderShopProducts(listOfProducts){
    if(listOfShopProducts.length === 0){ // If the shop contains no products, this check is performed first; otherwise, the user would see the wrong message.
        shopProductsContainer.innerHTML = 'Sorry, our products are coming soon. Please check back later.';
        return;
    }
    if(listOfProducts.length === 0){ // There are products in the shop, but none of them match the current search or category, so the user sees a "not found" message.
        shopProductsContainer.innerHTML = 'Unfortunately, this product was not found. Try searching for another product.';
        return;
    }
    const productsHTML = listOfProducts.map((product) => { // Capitalize the first letter in every word in the name and the category for display only (the product data doesn't change).
        const nameOfProductForHTML = escapeHTML(capitalizeEachWord(product.name));
        // The Add button has an `aria-label` so that a screen reader can announce which product the button belongs to.
        return `
            <div class="product-card">
                <h2>${nameOfProductForHTML}</h2>
                <p>${escapeHTML(capitalizeEachWord(product.category))}</p>
                <p>${escapeHTML(product.description)}</p>
                <p>${returnPriceWithTwoDecimalPlaces(product.price)} ₴</p>
                <button class="add-btn" data-id="${product.id}" aria-label="Add ${nameOfProductForHTML} to the cart">Add</button>
            </div>
        `;
    }).join('');
    shopProductsContainer.innerHTML = productsHTML;
}

loadShopProducts();
