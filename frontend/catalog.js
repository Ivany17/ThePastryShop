// catalog.js
import {
    serverAddress,
    sortFromNewToOld,
    filterByName,
    returnTheNumberOfTheExistingPage,
    returnTheProductsOfThePage,
    renderThePageBtns,
    attachAnEventListenerToHeaderBtns,
    attachAnEventListenerToPageBtns,
    filterByCategory,
    markTheChosenCategoryBtn
} from './shared.js';

const productsContainer = document.getElementById('products-container');
export let listOfProducts;
let currentProductsByCategory; // Stores the current list of products of the chosen category, or all products if no category is chosen.
let numberOfTheCurrentPage = 1;
let chosenCategory;
let inputSearchProducts;
let renderProducts;
let errorLoadingProductsPhrase;

// Stores the settings of the page, attaches the search, category and page button handlers, and loads the products.
export function launchTheCatalog(renderProductsFunction, errorPhrase, category){
    inputSearchProducts = document.getElementById('input-search-products');
    renderProducts = renderProductsFunction;
    errorLoadingProductsPhrase = errorPhrase;
    chosenCategory = category;
    inputSearchProducts.addEventListener('input', () => {
        numberOfTheCurrentPage = 1;
        filterAndRenderByName();
    });
    attachAnEventListenerToHeaderBtns((categoryOfHeaderBtn) => {
        numberOfTheCurrentPage = 1;
        inputSearchProducts.value = '';
        chosenCategory = categoryOfHeaderBtn;
        showProductsOfChosenCategory();
    });
    attachAnEventListenerToPageBtns((pageNumber) => {
        numberOfTheCurrentPage = pageNumber;
        filterAndRenderByName();
    });
    loadProducts();
}

function showCurrentListOfProducts(currentListOfProducts){
    currentProductsByCategory = sortFromNewToOld(currentListOfProducts); // The sorted list is stored here so that search filters it and keeps the newest-first order.
    filterAndRenderByName();
}

// Marks the button of the chosen category and shows its products, or all products if no category is chosen.
function showProductsOfChosenCategory(){
    markTheChosenCategoryBtn(chosenCategory ?? ''); // The All button has an empty `data-category`, so an empty string stands for no chosen category.
    if(!listOfProducts){
        return;
    }
    const productsToShow = chosenCategory ? filterByCategory(listOfProducts, chosenCategory) : listOfProducts;
    showCurrentListOfProducts(productsToShow);
}

// Filters products by name, corrects the current page number if it no longer exists, shows products on the current page, and renders the page buttons.
function filterAndRenderByName(){
    if(!currentProductsByCategory){ // If the list of products fails to load for any reason, the `return` prevents `.filter` from being called on `undefined`.
        return;
    }
    const filteredByName = filterByName(currentProductsByCategory, inputSearchProducts.value);
    numberOfTheCurrentPage = returnTheNumberOfTheExistingPage(filteredByName, numberOfTheCurrentPage);
    const currentListOfProductsOnTheSpecificPage = returnTheProductsOfThePage(filteredByName, numberOfTheCurrentPage);
    renderProducts(currentListOfProductsOnTheSpecificPage);
    renderThePageBtns(filteredByName, numberOfTheCurrentPage);
}

function renderCatalogAfterLoadingError(){
    productsContainer.innerHTML = errorLoadingProductsPhrase;
    renderThePageBtns([]);
}

export async function loadProducts(){
    try {
        const getResponse = await fetch(`${serverAddress}/api/products`);
        if(!getResponse.ok){ // An unreachable server is handled by `catch`, so a server error response is stopped here before it is read as a list.
            renderCatalogAfterLoadingError();
            console.error(`Failed to load the products. The server returned an error with ${getResponse.status}`);
            return;
        }
        listOfProducts = await getResponse.json();
        showProductsOfChosenCategory();
    } catch (error){
        renderCatalogAfterLoadingError();
        console.error(error);
    }
}