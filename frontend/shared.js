//shared.js
export const serverAddress = 'http://localhost:5160';

export const somethingWentWrongPhrase = 'Something went wrong. Please try again';

const logoHTML = `<a href="index.html">
        <h2>Charodiya</h2>
    </a>`;

const navHTML = `<nav>
        <button data-category="">All</button>
        <button data-category="cake">Cakes</button>
        <button data-category="pastry">Pastries</button>
        <button data-category="cookie">Cookies</button>
    </nav>`;

const addressHTML = `<address>
        <p>Osvita street, 35</p>
        <p>+380 95 768 09 33</p>
        <p>8 am - 5 pm</p>
    </address>`;

const copyrightHTML = '<p>&copy; Charodiya, 2026</p>';

const searchProductsFieldHTML = '<input type="search" id="search-products" aria-label="Search products">';

export function renderHeader(page){ // With `export`, a file can make functions and variables accessible so that other files can use them. Without `export`, everything remains inside the file.
    const header = document.getElementById('header-container');
    let headerHTML = logoHTML;
    switch(page){
        case 'welcome':
            headerHTML += navHTML;
            break;
        case 'shop':
            headerHTML += searchProductsFieldHTML;
            headerHTML += navHTML;
            headerHTML += '<button id="cart-btn" aria-label="Open and close the cart">🛒</button>';
            break;
        case 'admin':
            headerHTML += searchProductsFieldHTML;
            headerHTML += navHTML;
            headerHTML += '<a href="shop.html">To Shop</a>';
            break;
        default:
            console.error('Wrong page');
    }
    header.innerHTML = headerHTML;
}

export function renderFooter(page){
    const footer = document.getElementById('footer-container');
    let footerHTML = logoHTML;
    footerHTML += addressHTML;
    footerHTML += copyrightHTML;
    switch(page){
        case 'welcome': // In this case, `break` is omitted because `welcome` has the same code as `shop`.
        case 'shop':
            footerHTML += '<a href="admin.html">To Admin</a>';
            break;
        case 'admin':
            break;
        default:
            console.error('Wrong page');
    }
    footer.innerHTML = footerHTML;
}

export function findProductById(listOfProducts, button){
    const buttonId = getButtonId(button);
    return listOfProducts.find(product => product.id === buttonId);
}

export function showToastMessage(textMessage){
    const toastContainer = document.getElementById('toast-container');
    const toastMessage = document.createElement('p'); // Create a new HTML element and save it in memory.
    toastMessage.textContent = textMessage;
    toastContainer.append(toastMessage); // Add the new element to `toastContainer` and show it.
    setTimeout(() => toastMessage.remove(), 3000); // An arrow function is needed to remove an element in 3 seconds, rather than immediately.
}

// Makes the first letter of each word uppercase and all other letters lowercase.
export function capitalizeEachWord(phrase){
    return phrase
        .toLowerCase()
        .trim() // Use `trim()` before the phrase is split to remove extra spaces before and after the text; otherwise, extra spaces would be left at the edges of the phrase.
        .split(/\s+/) // Use a regular expression (regex) pattern that treats one or more spaces within a phrase as a single separator; without it, spaces within a phrase would result in empty words and double spaces.
        .map(word => word.charAt(0).toUpperCase() + word.slice(1)) // If the string is empty, `word.charAt(0)` returns an empty string, on which `toUpperCase()` can be used, unlike `word[0]`, which would break the code.
        .join(' ');
}

export function removeExtraSpaces(phrase){
    return phrase.trim().replace(/\s+/g, ' '); // Remove extra spaces in the middle using `replace()` and at the beginning and at the end of a phrase using `trim()`, ensuring the extra spaces do not affect the search and do not reach the server.
}

export function hasTheFormEmptyFields(filledForm){
    return filledForm.Name.length === 0 || filledForm.Description.length === 0 || Number.isNaN(filledForm.Price) || filledForm.Price <= 0;
}

// Returns a price as text for display only, so that every price in the project looks the same and the format can be changed in one place.
export function showPriceWithTwoDecimalPlaces(price){
    return price.toFixed(2); // Round the number using `.toFixed()` to remove floating-point tails like `299.96999999999997`; return text with exactly two digits after the decimal point.
}

export function showErrorMessage(toastErrorMsg, consoleErrorMsg){
    showToastMessage(toastErrorMsg);
    console.error(consoleErrorMsg);
}

export function getButtonId(button){
    return parseInt(button.dataset.id, 10); // To prevent `parseInt` from having to guess the number system, the number `10` after the comma indicates that this is definitely a decimal number.
}

// Attaches one click handler to the `<nav>` instead of one handler per button.
// Calls the callback provided by each file, passing it the category of the clicked button.
export function attachAnEventListenerToHeaderBtns(whatToDoWithCategoryOfHeaderBtn){
    const containerOfHeaderBtns = document.querySelector('nav');
    containerOfHeaderBtns.addEventListener('click', (event) => {
        const clickedHeaderBtn = event.target.closest('button');
        if(!clickedHeaderBtn){
            return;
        }
        const categoryOfHeaderBtn = clickedHeaderBtn.dataset.category;
        whatToDoWithCategoryOfHeaderBtn(categoryOfHeaderBtn);
    });
}

// Sorts a copy so the original list stays unchanged (a larger `id` means a newer product).
export function sortFromNewToOld(listOfProducts){
    const sortedProducts = [...listOfProducts].sort((firstProduct, secondProduct) => secondProduct.id - firstProduct.id);
    return sortedProducts;
}

// Returns a colon followed by the error text from the response body if the code is `400`, and an empty string for any other code, because the body is not always sent.
export async function createStringForTheToast(response){
    if(response.status === 400){
        return `: ${await response.json()}`;
    }
    return '';
}

// This block replaces dangerous characters with safe ones before they reach `innerHTML`, ensuring the text is displayed as plain text.
// The replacement for the ampersand (`&`) must come first, because the safe codes for other characters also contain an ampersand.
function replaceAmpersand(text){
    return text.replaceAll('&', '&amp;');
}

function replaceLeftAngleBracket(text){
    return text.replaceAll('<', '&lt;');
}

function replaceRightAngleBracket(text){
    return text.replaceAll('>', '&gt;');
}

function replaceDoubleQuote(text){
    return text.replaceAll('"', '&quot;');
}

function replaceSingleQuote(text){
    return text.replaceAll(`'`, '&#39;');
}

// A function that combines the five escape functions into a chain and invokes them in the correct order to escape text before inserting it into `innerHTML`.
export function escapeHTML(text){
    const ampersand = replaceAmpersand(text);
    const leftAngleBracket = replaceLeftAngleBracket(ampersand);
    const rightAngleBracket = replaceRightAngleBracket(leftAngleBracket);
    const doubleQuote = replaceDoubleQuote(rightAngleBracket);
    const singleQuote = replaceSingleQuote(doubleQuote);
    return singleQuote;
}