// admin.js
import {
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
    createStringForTheToast,
    returnTextForTokenHeader,
    tokenLabelPhrase
} from './shared.js';
import {
    listOfProducts,
    launchTheCatalog,
    loadProducts
} from './catalog.js';

const adminProductsContainer = document.getElementById('products-container');
const inputNameOfTheProduct = document.getElementById('input-name-of-the-product');
const inputDescriptionOfTheProduct = document.getElementById('input-description-of-the-product');
const inputPriceOfTheProduct = document.getElementById('input-price-of-the-product');
const inputCategoryOfTheProduct = document.getElementById('input-category-of-the-product');
const inputPhotoOfTheProduct = document.getElementById('input-photo-of-the-product');
const addProductBtn = document.getElementById('add-product-btn');
const editContainer = document.getElementById('edit-container');
const editNameOfTheProduct = document.getElementById('edit-name-of-the-product');
const editDescriptionOfTheProduct = document.getElementById('edit-description-of-the-product');
const editPriceOfTheProduct = document.getElementById('edit-price-of-the-product');
const editCategoryOfTheProduct = document.getElementById('edit-category-of-the-product');
const editPhotoOfTheProduct = document.getElementById('edit-photo-of-the-product');
const saveChangesBtn = document.getElementById('save-changes-btn');
const cancelBtn = document.getElementById('cancel-btn');
const theWholeAdminContainer = document.getElementById('admin-container');
const loginContainer = document.getElementById('login-container');
const inputAdminPassword = document.getElementById('input-admin-password');
const loginBtn = document.getElementById('login-btn');
const logoutBtn = document.getElementById('logout-btn');
const addFormContainer = document.getElementById('add-form-container');
const editFormContainer = document.getElementById('edit-form-container');
const filledFieldsAndPositivePricePhrase = 'All fields must be filled in. The price must be greater than 0.';
const failedToLoadProductsPhrase = 'Failed to load products. Please check the server.';
let currentEditId;

renderHeader('admin');
renderFooter('admin');

const navigationContainer = document.getElementById('navigation-container'); // Created by `renderHeader`, so it can only be found after the header is rendered.

if(sessionStorage.getItem(tokenLabelPhrase)){ // A saved token keeps the administrator logged in after the page is reloaded.
    showTheAdminPage();
}

function createProductFromFields(nameField, categoryField, descriptionField, priceField, photoField){
    return {
        name: removeExtraSpaces(nameField.value),
        category: categoryField.value,
        description: removeExtraSpaces(descriptionField.value),
        price: parseFloat(priceField.value),
        photoLinks: [photoField.value],
    };
}

function renderAdminProducts(listOfCurrentProducts){
    if(listOfProducts.length === 0){ // If there are no products from the server at all, this check runs first; otherwise, the message `No products found.` would be shown instead.
        adminProductsContainer.innerHTML = 'There are no products yet.';
        return;
    }
    if(listOfCurrentProducts.length === 0){ // There are products in the list, but none of them match the current search or category, so the administrator sees a "not found" message.
        adminProductsContainer.innerHTML = 'No products found.';
        return;
    }
    const productsHTML = listOfCurrentProducts.map((product) => { // Capitalize the first letter in every word in the name and the category for display only (the product data doesn't change).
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
    const productToDelete = findProductById(listOfProducts, deleteBtn);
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
        if(hasTheSessionEnded(deleteResponse)){
            return;
        }
        loadProducts();
        adminProductsContainer.focus(); // Reloading the products redraws the cards, so the focus is moved to their container, which stays.
        if(deleteResponse.ok){
            showToastMessage(`${nameOfTheProduct} deleted successfully`);
        } else {
            showErrorMessage(`${nameOfTheProduct} was not deleted`, `Failed to delete the product. The server returned an error with ${deleteResponse.status}`);
        }
    } catch (error){
        showErrorMessage(`${nameOfTheProduct} was not deleted. Check if the server is running.`, error);
        deleteBtn.disabled = false;
        deleteBtn.focus(); // A disabled button loses the keyboard focus, so it is returned after the button is enabled again.
    } finally {
        deleteBtn.disabled = false;
    }
}

function openEditWindow(editBtn){
    const productToEdit = findProductById(listOfProducts, editBtn);
    if(productToEdit === undefined){
        return;
    }
    editNameOfTheProduct.value = productToEdit.name;
    editDescriptionOfTheProduct.value = productToEdit.description;
    editPriceOfTheProduct.value = productToEdit.price;
    editCategoryOfTheProduct.value = productToEdit.category.toLowerCase(); // Convert the category to lowercase, because the value in the database might start with an uppercase letter, while the values in the drop-down list are in lowercase.
    editPhotoOfTheProduct.value = productToEdit.photoLinks;
    editContainer.showModal();
    currentEditId = productToEdit.id;
}

function closeEditWindow(){
    editContainer.close();
}

function showTheAdminPage(){
    navigationContainer.hidden = false;
    loginContainer.hidden = true;
    theWholeAdminContainer.hidden = false;
}

// Shows the login screen instead of the admin page, closes the edit window and deletes the token.
function hideTheAdminPage(){
    navigationContainer.hidden = true;
    loginContainer.hidden = false;
    theWholeAdminContainer.hidden = true;
    closeEditWindow();
    sessionStorage.removeItem(tokenLabelPhrase);
}

// Returns `true` if the server rejected the token with a `401` error and closes the admin page; otherwise, returns `false`.
function hasTheSessionEnded(serverResponse){
    if(serverResponse.status === 401){
        hideTheAdminPage();
        showErrorMessage('Session ended, please log in again', `The server rejected the token and returned an error with ${serverResponse.status}`);
        return true;
    }
    return false;
}

function returnHeaders(){
    return { 'Content-Type': 'application/json', 'Authorization': returnTextForTokenHeader() };
}

loginContainer.addEventListener('submit', async (event) => {
    event.preventDefault();
    const passwordToBackend = {
        password: inputAdminPassword.value,
    };
    const isLoginBtnFocused = document.activeElement === loginBtn;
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
        sessionStorage.setItem(tokenLabelPhrase, tokenFromBackend); // Unlike `localStorage`, `sessionStorage` deletes the token when the tab is closed.
        inputAdminPassword.value = ''; // The password is cleared only after a successful login, so after an error it can be corrected.
        showTheAdminPage();
    } catch (error){
        showErrorMessage('The login was not successful. Check if the server is running.', error);
    } finally {
        loginBtn.disabled = false;
        if(isLoginBtnFocused){
            loginBtn.focus(); // A disabled button loses the keyboard focus, so it is returned after the button is enabled again.
        }
    }
});

logoutBtn.addEventListener('click', hideTheAdminPage);

adminProductsContainer.addEventListener('click', (event) => { // A single event handler on a persistent container works for all buttons, even those created later, so it doesn't need to be re-attached after every re-render of the container.
    const deleteBtn = event.target.closest('.delete-btn');
    const editBtn = event.target.closest('.edit-btn');
    if(deleteBtn){
        deleteProduct(deleteBtn);
    } else if(editBtn){
        openEditWindow(editBtn);
    }
});

addFormContainer.addEventListener('submit', async (event) => {
    event.preventDefault();
    const newProduct = createProductFromFields(inputNameOfTheProduct, inputCategoryOfTheProduct, inputDescriptionOfTheProduct, inputPriceOfTheProduct, inputPhotoOfTheProduct);
    if(hasTheFormInvalidFields(newProduct)){
        showToastMessage(filledFieldsAndPositivePricePhrase);
        return;
    }
    const nameOfTheProduct = capitalizeEachWord(newProduct.name);
    const isAddProductBtnFocused = document.activeElement === addProductBtn;
    addProductBtn.disabled = true;
    try {
        const postResponse = await fetch(`${serverAddress}/api/products`, {
            method: 'POST',
            headers: returnHeaders(),
            body: JSON.stringify(newProduct),
        });
        if(hasTheSessionEnded(postResponse)){
            return;
        }
        loadProducts();
        if(postResponse.ok){ // The form is cleared only after success, so after an error the data can be corrected.
            addFormContainer.reset();
            showToastMessage(`${nameOfTheProduct} added successfully to the ${capitalizeEachWord(newProduct.category)} category`);
        } else {
            const errorTextFromTheServer = await createStringForTheToast(postResponse);
            showErrorMessage(`${nameOfTheProduct} was not added${errorTextFromTheServer}`, `Failed to add the product. The server returned an error with ${postResponse.status}`);
        }
    } catch (error){
        showErrorMessage(`${nameOfTheProduct} was not added. Check if the server is running.`, error);
    } finally {
        addProductBtn.disabled = false;
        if(isAddProductBtnFocused){
            addProductBtn.focus(); // A disabled button loses the keyboard focus, so it is returned after the button is enabled again.
        }
    }
});

editFormContainer.addEventListener('submit', async (event) => {
    event.preventDefault();
    const changedProduct = createProductFromFields(editNameOfTheProduct, editCategoryOfTheProduct, editDescriptionOfTheProduct, editPriceOfTheProduct, editPhotoOfTheProduct);
    if(hasTheFormInvalidFields(changedProduct)){
        showToastMessage(filledFieldsAndPositivePricePhrase);
        return;
    }
    const nameOfTheProduct = capitalizeEachWord(changedProduct.name);
    const isSaveChangesBtnFocused = document.activeElement === saveChangesBtn;
    saveChangesBtn.disabled = true;
    try {
        const putResponse = await fetch(`${serverAddress}/api/products/${currentEditId}`, {
            method: 'PUT',
            headers: returnHeaders(),
            body: JSON.stringify(changedProduct),
        });
        if(hasTheSessionEnded(putResponse)){
            return;
        }
        await loadProducts();
        if(putResponse.ok){
            closeEditWindow();
            const newEditBtn = adminProductsContainer.querySelector(`.edit-btn[data-id="${currentEditId}"]`); // Reloading the products redraws the cards, so the new Edit button is found to give it the keyboard focus back.
            newEditBtn?.focus();
            showToastMessage(`${nameOfTheProduct} changed successfully`);
        } else {
            const errorTextFromTheServer = await createStringForTheToast(putResponse);
            showErrorMessage(`${nameOfTheProduct} was not changed${errorTextFromTheServer}`, `Failed to change the product. The server returned an error with ${putResponse.status}`);
        }
    } catch (error){
        showErrorMessage(`${nameOfTheProduct} was not changed. Check if the server is running.`, error);
    } finally {
        saveChangesBtn.disabled = false;
        if(isSaveChangesBtnFocused){
            saveChangesBtn.focus(); // A disabled button loses the keyboard focus, so it is returned after the button is enabled again.
        }
    }
});

cancelBtn.addEventListener('click', closeEditWindow);

launchTheCatalog(renderAdminProducts, failedToLoadProductsPhrase, null);