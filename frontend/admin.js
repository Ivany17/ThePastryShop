// admin.js
import { // Thanks to imports, the file can access the functions and variables from `shared.js`. The import line immediately reveals the file's dependencies.
    renderHeader,
    renderFooter,
    serverAddress,
    findProductById,
    showToastMessage,
    capitalizeEachWord,
    removeExtraSpaces,
    hasTheFormInvalidFields,
    returnPriceWithTwoDecimalPlaces,
    showErrorMessage,
    escapeHTML,
    attachAnEventListenerToHeaderBtns,
    sortFromNewToOld,
    createStringForTheToast,
    returnTheProductsOfThePage,
    renderThePageBtns,
    attachAnEventListenerToPageBtns,
    filterByName,
    filterByCategory,
    returnTheNumberOfTheExistingPage,
    returnTextForTokenHeader,
    tokenLabelPhrase
} from './shared.js';

const adminProductsContainer = document.getElementById('products-container');
const inputNameOfTheProduct = document.getElementById('input-name-of-the-product');
const inputDescriptionOfTheProduct = document.getElementById('input-description-of-the-product');
const inputPriceOfTheProduct = document.getElementById('input-price-of-the-product');
const productCategories = document.getElementById('product-categories');
const inputPhotoOfTheProduct = document.getElementById('input-photo-of-the-product');
const addProductBtn = document.getElementById('add-product-btn');
const modalOverlay = document.querySelector('.modal-overlay');
const editNameOfTheProduct = document.getElementById('edit-name-of-the-product');
const editDescriptionOfTheProduct = document.getElementById('edit-description-of-the-product');
const editPriceOfTheProduct = document.getElementById('edit-price-of-the-product');
const editProductCategories = document.getElementById('edit-product-categories');
const editPhotoOfTheProduct = document.getElementById('edit-photo-of-the-product');
const saveChangesBtn = document.getElementById('save-changes-btn');
const cancelBtn = document.getElementById('cancel-btn');
const theWholeAdminContainer = document.getElementById('admin-container');
const loginContainer = document.getElementById('login-container');
const inputAdminPassword = document.getElementById('admin-password');
const loginBtn = document.getElementById('login-btn');
const filledFieldsAndPositivePricePhrase = 'All fields must be filled in. The price must be greater than 0.';
let currentEditId;
let listOfAdminProducts;
let currentAdminProductsByCategory; // Stores the current list of products of the chosen category, or all products if no category is chosen.
let chosenCategory = null; // Stores the selected category, so that it stays after adding, editing, or deleting a product. `null` or an empty string means that no category is selected.
let numberOfTheCurrentPage = 1;

closeEditWindow();

renderHeader('admin');
renderFooter('admin');

const navigationContainer = document.getElementById('navigation-container');
const searchAdminProducts = document.getElementById('search-products');

if(sessionStorage.getItem(tokenLabelPhrase)){
    showTheAdminPage();
}

searchAdminProducts.addEventListener('input', () => {
    numberOfTheCurrentPage = 1;
    filterAndRenderByName();
});

attachAnEventListenerToHeaderBtns((categoryOfHeaderBtn) => {
    numberOfTheCurrentPage = 1;
    searchAdminProducts.value = '';
    chosenCategory = categoryOfHeaderBtn;
    showProductsOfChosenCategory();
});

attachAnEventListenerToPageBtns((pageNumber) => {
    numberOfTheCurrentPage = pageNumber;
    filterAndRenderByName();
});

// Filters products by name, corrects the current page number if it no longer exists, shows products on the current page, and renders the page buttons.
function filterAndRenderByName(){
    if(!currentAdminProductsByCategory){ // If the list of products fails to load for any reason, the `return` prevents `.filter` from being called on `undefined`.
        return;
    }
    const filteredByName = filterByName(currentAdminProductsByCategory, searchAdminProducts.value);
    numberOfTheCurrentPage = returnTheNumberOfTheExistingPage(filteredByName, numberOfTheCurrentPage);
    const currentListOfProductsOnTheSpecificPage = returnTheProductsOfThePage(filteredByName, numberOfTheCurrentPage);
    renderAdminProducts(currentListOfProductsOnTheSpecificPage);
    renderThePageBtns(filteredByName);
}

function showCurrentListOfProducts(currentListOfProducts){
    currentAdminProductsByCategory = sortFromNewToOld(currentListOfProducts); // The sorted list is stored here so that search filters it and keeps the newest-first order.
    filterAndRenderByName();
}

// Shows the products of the chosen category, or all products if no category is chosen.
function showProductsOfChosenCategory(){
    if(!listOfAdminProducts){
        return;
    }
    const productsToShow = chosenCategory ? filterByCategory(listOfAdminProducts, chosenCategory) : listOfAdminProducts;
    showCurrentListOfProducts(productsToShow);
}

async function loadAdminProducts(){
    try {
        const getResponse = await fetch(`${serverAddress}/api/products`);
        if(!getResponse.ok){ // An unreachable server is handled by `catch`, so a server error response is stopped here before it is read as a list.
            adminProductsContainer.innerHTML = 'Failed to load products. The server returned an error.';
            console.error(`Failed to load the products. The server returned an error with ${getResponse.status}`);
            renderThePageBtns([]);
            return;
        }
        listOfAdminProducts = await getResponse.json();
        showProductsOfChosenCategory();
    } catch (error){
        adminProductsContainer.innerHTML = 'Failed to load products. Check if the server is running.';
        console.error(error); // Output the actual cause of the error to the console for the developer.
        renderThePageBtns([]);
    }
}

function renderAdminProducts(listOfProducts){
    if(listOfAdminProducts.length === 0){ // If there are no products from the server at all, this check runs first; otherwise, the message `No products found.` would be shown instead.
        adminProductsContainer.innerHTML = 'There are no products yet.';
        return;
    }
    if(listOfProducts.length === 0){ // There are products in the list, but none of them match the current search or category, so the administrator sees a "not found" message.
        adminProductsContainer.innerHTML = 'No products found.';
        return;
    }
    const productsHTML = listOfProducts.map((product) => { // Capitalize the first letter in every word in the name and the category for display only (the product data doesn't change).
        const nameOfProductForHTML = escapeHTML(capitalizeEachWord(product.name));
        // The Delete and Edit buttons have an `aria-label` so that a screen reader can announce which product the button belongs to.
        return `
            <div class="product-card">
                <h2>${nameOfProductForHTML}</h2>
                <p>${escapeHTML(capitalizeEachWord(product.category))}</p>
                <p>${escapeHTML(product.description)}</p>
                <p>${returnPriceWithTwoDecimalPlaces(product.price)} ₴</p>
                <button class="delete-btn" data-id="${product.id}" aria-label="Delete ${nameOfProductForHTML} from the list">Delete</button>
                <button class="edit-btn" data-id="${product.id}" aria-label="Edit ${nameOfProductForHTML}">Edit</button>
            </div>
        `;
    }).join('');
    adminProductsContainer.innerHTML = productsHTML;
}

async function deleteProduct(deleteBtn){
    const productToDelete = findProductById(listOfAdminProducts, deleteBtn);
    if(productToDelete === undefined){ // If `productToDelete` is not found in the list, the function returns before reaching `confirm` and the request, to avoid working with `undefined`.
        return;
    }
    const nameOfTheProduct = capitalizeEachWord(productToDelete.name);
    if(!confirm(`Do you really want to delete ${nameOfTheProduct}?`)){
        return;
    }
    deleteBtn.disabled = true;
    try {
        const deleteResponse = await fetch(`${serverAddress}/api/products/${deleteBtn.dataset.id}`, {
            method: 'DELETE',
            headers: { 'Authorization': returnTextForTokenHeader() },
        });
        if(checkTheServerResponseStatus(deleteResponse)){
            deleteBtn.disabled = false;
            return;
        }
        loadAdminProducts();
        if(deleteResponse.ok){
            showToastMessage(`${nameOfTheProduct} deleted successfully`);
        } else {
            showErrorMessage(`${nameOfTheProduct} was not deleted`, `Failed to delete the product. The server returned an error with ${deleteResponse.status}`);
        }
    } catch (error){
        showErrorMessage(`${nameOfTheProduct} was not deleted. Check if the server is running.`, error);
        deleteBtn.disabled = false;
    }
}

function openEditWindow(editBtn){
    const productToEdit = findProductById(listOfAdminProducts, editBtn);
    if(productToEdit === undefined){
        return;
    }
    editNameOfTheProduct.value = productToEdit.name;
    editDescriptionOfTheProduct.value = productToEdit.description;
    editPriceOfTheProduct.value = productToEdit.price;
    editProductCategories.value = productToEdit.category.toLowerCase(); // Convert the category to lowercase, because the value in the database might start with an uppercase letter, while the values in the drop-down list are in lowercase.
    editPhotoOfTheProduct.value = productToEdit.photoLinks;
    modalOverlay.style.display = 'flex';
    editNameOfTheProduct.focus();
    currentEditId = productToEdit.id;
}

function closeEditWindow(){
    modalOverlay.style.display = 'none'; // Hide the modal window.
}

function showTheAdminPage(){
    navigationContainer.hidden = false;
    loginContainer.hidden = true;
    theWholeAdminContainer.hidden = false;
}

function hideTheAdminPage(){
    navigationContainer.hidden = true;
    loginContainer.hidden = false;
    theWholeAdminContainer.hidden = true;
    closeEditWindow();
}

function checkTheServerResponseStatus(serverResponse){
    if(serverResponse.status === 401){
        hideTheAdminPage();
        showErrorMessage('Session ended, please log in again', `The server rejected the token and returned an error with ${serverResponse.status}`);
        return true;
    }
    return false;
}

loginContainer.addEventListener('submit', async (event) => {
    event.preventDefault();
    const passwordToBackend = {
        Password: inputAdminPassword.value,
    };
    loginBtn.disabled = true;
    try {
        const postResponse = await fetch(`${serverAddress}/api/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(passwordToBackend),
        });
        if(!postResponse.ok){
            showErrorMessage('The login was not successful', `Failed to enter the admin page. The server returned an error with ${postResponse.status}`);
            return;
        }
        const tokenFromBackend = await postResponse.json();
        sessionStorage.setItem(tokenLabelPhrase, tokenFromBackend);
        inputAdminPassword.value = '';
        showTheAdminPage();
    } catch (error){
        showErrorMessage('The password was not sent to the server. Check if the server is running.', error);
    } finally {
        loginBtn.disabled = false;
    }
});

adminProductsContainer.addEventListener('click', (event) => { // A single event handler on a persistent container works for all buttons, even those created later, so it doesn't need to be re-attached after every re-render of the container.
    const deleteBtn = event.target.closest('.delete-btn');
    const editBtn = event.target.closest('.edit-btn');
    if(deleteBtn){
        deleteProduct(deleteBtn);
    } else if(editBtn){
        openEditWindow(editBtn);
    }
});

addProductBtn.addEventListener('click', async () => {
    const newProduct = {
        Name: removeExtraSpaces(inputNameOfTheProduct.value), // The function `removeExtraSpaces` from `shared.js` prevents data containing extra spaces from reaching the server.
        Category: productCategories.value,
        Description: removeExtraSpaces(inputDescriptionOfTheProduct.value),
        Price: parseFloat(inputPriceOfTheProduct.value),
        PhotoLinks: [inputPhotoOfTheProduct.value],
    };
    if(hasTheFormInvalidFields(newProduct)){
        showToastMessage(filledFieldsAndPositivePricePhrase);
        return;
    }
    const nameOfTheProduct = capitalizeEachWord(newProduct.Name);
    addProductBtn.disabled = true;
    try {
        const postResponse = await fetch(`${serverAddress}/api/products`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': returnTextForTokenHeader() },
            body: JSON.stringify(newProduct),
        });
        if(checkTheServerResponseStatus(postResponse)){
            return;
        }
        loadAdminProducts();
        if(postResponse.ok){ // Clear form fields and display a toast message only if the response from the server is successful. Therefore, in the event of an error, the form remains filled out, and the administrator can correct the data.
            inputNameOfTheProduct.value = ''; // Clear the field after sending data to the server.
            inputDescriptionOfTheProduct.value = '';
            inputPriceOfTheProduct.value = '';
            inputPhotoOfTheProduct.value = ''; // Clear the plain text, not the array that is created within the object.
            productCategories.selectedIndex = 0; // Reset the drop-down list, where the first option has the index `0`, so that the category is set back to the default for the next product.
            showToastMessage(`${nameOfTheProduct} added successfully to the ${capitalizeEachWord(newProduct.Category)} category`); // At this moment, the form fields have already been cleared, and the object still holds the values.
        } else {
            const errorTextFromTheServer = await createStringForTheToast(postResponse);
            showErrorMessage(`${nameOfTheProduct} was not added${errorTextFromTheServer}`, `Failed to add the product. The server returned an error with ${postResponse.status}`);
        }
    } catch (error){
        showErrorMessage(`${nameOfTheProduct} was not added. Check if the server is running.`, error);
    } finally {
        addProductBtn.disabled = false;
    }
});

saveChangesBtn.addEventListener('click', async () => {
    const changedProduct = {
        Name: removeExtraSpaces(editNameOfTheProduct.value),
        Category: editProductCategories.value,
        Description: removeExtraSpaces(editDescriptionOfTheProduct.value),
        Price: parseFloat(editPriceOfTheProduct.value),
        PhotoLinks: [editPhotoOfTheProduct.value],
    };
    if(hasTheFormInvalidFields(changedProduct)){
        showToastMessage(filledFieldsAndPositivePricePhrase);
        return;
    }
    const nameOfTheProduct = capitalizeEachWord(changedProduct.Name);
    saveChangesBtn.disabled = true;
    try {
        const putResponse = await fetch(`${serverAddress}/api/products/${currentEditId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', 'Authorization': returnTextForTokenHeader() },
            body: JSON.stringify(changedProduct),
        });
        if(checkTheServerResponseStatus(putResponse)){
            return;
        }
        loadAdminProducts();
        if(putResponse.ok){
            closeEditWindow();
            showToastMessage(`${nameOfTheProduct} changed successfully`);
        } else {
            const errorTextFromTheServer = await createStringForTheToast(putResponse);
            showErrorMessage(`${nameOfTheProduct} was not changed${errorTextFromTheServer}`, `Failed to change the product. The server returned an error with ${putResponse.status}`);
        }
    } catch (error){
        showErrorMessage(`${nameOfTheProduct} was not changed. Check if the server is running.`, error);
    } finally {
        saveChangesBtn.disabled = false;
    }
});

cancelBtn.addEventListener('click', () => {
    closeEditWindow();
});

document.addEventListener('keydown', (event) => {
    if(event.key === 'Escape'){
        closeEditWindow();
    }
});

loadAdminProducts();