// cart.js
import {
    serverAddress,
    somethingWentWrongPhrase,
    showToastMessage,
    capitalizeEachWord,
    returnPriceWithTwoDecimalPlaces,
    showErrorMessage,
    escapeHTML,
    getButtonId
} from './shared.js';

const cartContainer = document.getElementById('cart-container');
const totalPriceContainer = document.getElementById('total-price-container');
const cardsContainer = document.getElementById('cards-container');
const buyBtn = document.getElementById('buy-btn');
const errorLoadingCartPhrase = `We couldn't load the cart. Please try again later.`;
let cartData;

// Attaches a click handler to the cart button that opens or closes the cart and loads its cards when it opens.
export function launchTheCart(){
    const cartBtn = document.getElementById('cart-btn');
    cartBtn.addEventListener('click', () => {
        document.body.classList.toggle('open-cart-for-body');
        cartContainer.classList.toggle('open-cart');
        const isTheCartOpen = cartContainer.classList.contains('open-cart');
        if(isTheCartOpen){
            loadProductsInTheCart();
        }
        cartBtn.setAttribute('aria-expanded', isTheCartOpen);
    });
}

function findTheCardById(button){
    const buttonId = getButtonId(button);
    return cartData.find((cardInTheCart) => cardInTheCart.productItem.id === buttonId);
}

async function changeProductQuantity(quantityBtn){
    const cardWithQuantity = findTheCardById(quantityBtn);
    if(cardWithQuantity === undefined){ // If `cardWithQuantity` is not found in the list, the function returns before reaching the request, to avoid working with `undefined`.
        return;
    }
    const changeInQuantity = quantityBtn.classList.contains('plus-btn') ? 1 : -1;
    const newQuantity = cardWithQuantity.quantity + changeInQuantity; // The variable holds the current quantity of the product plus the change in quantity, without changing the quantity in the product card.
    const changedQuantity = { // The server expects the new quantity as a property of an object.
        quantity: newQuantity, // The server reads `quantity` into the `Quantity` property of `UpdateQuantityRequest` in `RequestClasses.cs`.
    };
    quantityBtn.disabled = true; // Disable the button to prevent sending new requests before the previous one has been processed.
    const idOfTheBtn = quantityBtn.dataset.id;
    try {
        const putQuantityResponse = await fetch(`${serverAddress}/api/cart/${idOfTheBtn}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(changedQuantity),
        });
        await loadProductsInTheCart(); // `changeProductQuantity` waits for the cart to load and re-render, ensuring that the error message `somethingWentWrongPhrase` appears only after that.
        const classOfTheBtn = quantityBtn.className;
        const newQuantityBtn = cardsContainer.querySelector(`.${classOfTheBtn}[data-id="${idOfTheBtn}"]`); // Redrawing removes the clicked button, so the new one is found to give it the keyboard focus back.
        const newPlusBtn = cardsContainer.querySelector(`.plus-btn[data-id="${idOfTheBtn}"]`);
        const btnToFocus = newQuantityBtn?.disabled ? newPlusBtn : newQuantityBtn; // A disabled button cannot receive focus, so the plus button gets it instead.
        btnToFocus?.focus();
        if(!putQuantityResponse.ok){
            showErrorMessage(somethingWentWrongPhrase, `Failed to change the quantity of the product in the cart. The server returned an error with ${putQuantityResponse.status}`);
        }
    } catch (error){
        showErrorMessage(somethingWentWrongPhrase, error);
        quantityBtn.disabled = false; // Enable the button if the server fails to respond and the cart is not re-rendered, allowing the user to retry without reloading the page.
        quantityBtn.focus(); // A disabled button loses the keyboard focus, so it is returned after the button is enabled again.
    }
}

async function removeProductFromTheCart(removeBtn){
    const cardToRemove = findTheCardById(removeBtn);
    if(cardToRemove === undefined){
        return;
    }
    const nameOfTheProduct = capitalizeEachWord(cardToRemove.productItem.name);
    if(!confirm(`Do you really want to remove ${nameOfTheProduct} from the cart?`)){
        return;
    }
    removeBtn.disabled = true;
    try {
        const removeResponse = await fetch(`${serverAddress}/api/cart/${removeBtn.dataset.id}`, {
            method: 'DELETE',
        });
        loadProductsInTheCart();
        cardsContainer.focus(); // Redrawing removes the Remove button, so the focus is moved to the cards container, which stays.
        if(removeResponse.ok){
            showToastMessage(`${nameOfTheProduct} removed successfully from the cart`);
        } else {
            showErrorMessage(`${nameOfTheProduct} was not removed from the cart`, `Failed to remove the product from the cart. The server returned an error with ${removeResponse.status}`);
        }
    } catch (error){
        showErrorMessage(somethingWentWrongPhrase, error);
        removeBtn.disabled = false;
        removeBtn.focus(); // A disabled button loses the keyboard focus, so it is returned after the button is enabled again.
    }
}

cardsContainer.addEventListener('click', (event) => { // A single event handler on a persistent container works for all buttons, even those created later, so it doesn't need to be re-attached after every re-render of the container.
    const removeBtn = event.target.closest('.remove-btn');
    const quantityBtn = event.target.closest('.minus-btn, .plus-btn');
    if(removeBtn){
        removeProductFromTheCart(removeBtn);
    } else if(quantityBtn){
        changeProductQuantity(quantityBtn);
    }
});

cardsContainer.addEventListener('change', async (event) => {
    const checkedCheckboxInTheCart = event.target.closest('.checked-product-in-the-cart');
    if(checkedCheckboxInTheCart === null){
        return;
    }
    const checkboxId = checkedCheckboxInTheCart.dataset.id;
    const checkboxStateObject = {
        isSelected: checkedCheckboxInTheCart.checked, // The server reads `isSelected` into the `IsSelected` property of `UpdateSelectedRequest` in `RequestClasses.cs`.
    };
    try {
        const putCheckboxResponse = await fetch(`${serverAddress}/api/cart/${checkboxId}/checkbox`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(checkboxStateObject),
        });
        if(!putCheckboxResponse.ok){
            showErrorMessage(somethingWentWrongPhrase, `Failed to change the checkbox state in the cart. The server returned an error with ${putCheckboxResponse.status}`);
        }
    } catch (error){
        showErrorMessage(somethingWentWrongPhrase, error);
    }
    await loadProductsInTheCart(); // Placed after `try`/`catch` so it always runs: the browser toggles the checkbox itself before the server replies, so the cart must be redrawn from the server data even if the request failed.
    const newCheckbox = cardsContainer.querySelector(`.checked-product-in-the-cart[data-id="${checkboxId}"]`); // Redrawing removes the clicked checkbox, so the new one is found to give it the keyboard focus back.
    newCheckbox?.focus();
});

buyBtn.addEventListener('click', async () => {
    buyBtn.disabled = true;
    try {
        const buySelectedResponse = await fetch(`${serverAddress}/api/cart/checked`, {
            method: 'DELETE',
        });
        loadProductsInTheCart();
        cardsContainer.focus(); // The Buy button is disabled during the request, so the focus is moved to the cards container, which stays.
        if(buySelectedResponse.ok){
            showToastMessage('Purchase completed successfully');
        } else {
            showErrorMessage(somethingWentWrongPhrase, `Failed to complete the purchase. The server returned an error with ${buySelectedResponse.status}`);
        }
    } catch (error){
        showErrorMessage(somethingWentWrongPhrase, error);
        buyBtn.disabled = false;
        buyBtn.focus(); // A disabled button loses the keyboard focus, so it is returned after the button is enabled again.
    }
});

export async function loadProductsInTheCart(){
    try {
        const getCartResponse = await fetch(`${serverAddress}/api/cart`);
        if(!getCartResponse.ok){ // An unreachable server is handled by `catch`, so a server error response is stopped here before it is read as a list.
            renderCartAfterLoadingError();
            console.error(`Failed to load the cart. The server returned an error with ${getCartResponse.status}`);
            return;
        }
        cartData = await getCartResponse.json();
        const totalPrice = sumThePricesInTheCart(cartData);
        renderProductsInTheCart(cartData, totalPrice);
        const listOfSelectedCards = findTheSelectedCards(cartData);
        const totalPriceOfSelectedCards = sumThePricesInTheCart(listOfSelectedCards);
        buyBtn.textContent = `Buy for ${returnPriceWithTwoDecimalPlaces(totalPriceOfSelectedCards)} ₴`;
        buyBtn.disabled = listOfSelectedCards.length === 0;
    } catch (error){
        renderCartAfterLoadingError();
        console.error(error);
    }
}

function renderCartAfterLoadingError(){
    buyBtn.disabled = true;
    buyBtn.textContent = 'Buy';
    cardsContainer.innerHTML = errorLoadingCartPhrase;
    totalPriceContainer.textContent = '';
}

function renderProductsInTheCart(listOfCards, sumOfProductPrices){
    totalPriceContainer.textContent = `Total price in the cart: ${returnPriceWithTwoDecimalPlaces(sumOfProductPrices)} ₴`;
    if(listOfCards.length === 0){
        cardsContainer.innerHTML = 'The cart is empty.';
        return;
    }
    const sortedCopyOfCards = [...listOfCards].sort((firstCard, secondCard) => new Date(secondCard.addedAt) - new Date(firstCard.addedAt)); // Sort a copy, not the original list, so that re-rendering the cart does not change the order of `cartData`; convert the text into a date to sort from newest to oldest.
    const productsHTML = sortedCopyOfCards.map((cardInTheCart) => { // Capitalize the first letter in every word in the name and the category for display only (the product data doesn't change).
        const productInTheCard = cardInTheCart.productItem;
        const nameOfProductForHTML = escapeHTML(capitalizeEachWord(productInTheCard.name));
        const idOfTheProduct = productInTheCard.id;
        const checkedInTag = cardInTheCart.isSelected ? 'checked' : '';
        const disabledInTag = cardInTheCart.quantity === 1 ? 'disabled' : ''; // The `disabled` attribute is added to the minus button at quantity 1, so a request that the server would reject (quantity below 1) is never sent.
        // The checkbox is wrapped in a `label` and the plus, minus and Remove buttons have an `aria-label`, so that a screen reader can announce which product each of them belongs to.
        return `
            <div class="product-card-in-the-cart">
                <label>
                    <input type="checkbox" class="checked-product-in-the-cart" data-id="${idOfTheProduct}" ${checkedInTag}> Select ${nameOfProductForHTML} for purchase
                </label>
                <button class="remove-btn" data-id="${idOfTheProduct}" aria-label="Remove ${nameOfProductForHTML} from the cart">Remove</button>
                <h2>${nameOfProductForHTML}</h2>
                <p>${escapeHTML(capitalizeEachWord(productInTheCard.category))}</p>
                <p>${escapeHTML(productInTheCard.description)}</p>
                <button class="minus-btn" data-id="${idOfTheProduct}" aria-label="Decrease quantity of ${nameOfProductForHTML}" ${disabledInTag}>-</button>
                <p>${cardInTheCart.quantity}</p>
                <button class="plus-btn" data-id="${idOfTheProduct}" aria-label="Increase quantity of ${nameOfProductForHTML}">+</button>
                <p>${returnPriceWithTwoDecimalPlaces(productInTheCard.price * cardInTheCart.quantity)} ₴</p>
            </div>
        `;
    }).join('');
    cardsContainer.innerHTML = productsHTML;
}

function sumThePricesInTheCart(cardsInTheCart){
    return cardsInTheCart.reduce((sumOfPrices, cardInTheCart) => sumOfPrices + cardInTheCart.productItem.price * cardInTheCart.quantity, 0);
}

function findTheSelectedCards(cardsInTheCart){
    return cardsInTheCart.filter((cardInTheCart) => cardInTheCart.isSelected);
}