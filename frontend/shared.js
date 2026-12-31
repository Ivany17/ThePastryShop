// shared.js
export const serverAddress = 'http://localhost:5160';
export const somethingWentWrongPhrase = 'Something went wrong. Please try again.';
export const tokenLabelPhrase = 'token';

const logoHTML = '<a href="index.html">Charodiya</a>';

const navHTML = `<nav>
        <button data-category="">All</button>
        <button data-category="cake">Cakes</button>
        <button data-category="pastry">Pastries</button>
        <button data-category="cookie">Cookies</button>
    </nav>`;

const addressHTML = `<address>
        <p>Osvita street, 35</p>
        <p><a href="tel:+380957680933">+380 95 768 09 33</a></p>
        <p>8 am - 5 pm</p>
    </address>`;

const theCurrentYear = new Date().getFullYear();
const copyrightHTML = `<p>&copy; Charodiya, ${theCurrentYear}</p>`;
const searchProductsFieldHTML = '<input type="search" id="input-search-products" placeholder="Search products" aria-label="Search products">';
const quantityOfProductsOnThePage = 12;
const pageBtnsContainer = document.getElementById('page-btns-container');

export function renderHeader(page){
    const header = document.getElementById('header-container');
    let headerHTML = logoHTML;
    switch(page){
        case 'welcome':
            headerHTML += navHTML;
            break;
        case 'shop':
            headerHTML += searchProductsFieldHTML;
            headerHTML += navHTML;
            headerHTML += '<button id="cart-btn" aria-label="Cart" aria-expanded="false">🛒</button>';
            break;
        case 'admin':
            headerHTML += '<div id="navigation-container" hidden>';
            headerHTML += searchProductsFieldHTML;
            headerHTML += navHTML;
            headerHTML += '</div>';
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
    return listOfProducts.find((product) => product.id === buttonId);
}

export function showToastMessage(textMessage){
    const editContainer = document.getElementById('edit-container');
    const toastContainer = document.getElementById('toast-container');
    const editToastContainer = document.getElementById('edit-toast-container');
    const toastMessage = document.createElement('p');
    const chosenContainer = editContainer?.open ? editToastContainer : toastContainer; // Toast messages are not visible on the page when the edit window is open.
    toastMessage.textContent = textMessage;
    chosenContainer.append(toastMessage);
    setTimeout(() => toastMessage.remove(), 3000);
}

// Makes the first letter of each word uppercase and all other letters lowercase.
export function capitalizeEachWord(phrase){
    return phrase
        .toLowerCase()
        .trim() // Use `trim()` before the phrase is split to remove extra spaces before and after the text; otherwise, extra spaces would be left at the edges of the phrase.
        .split(/\s+/) // Use a regular expression (regex) pattern that treats one or more spaces within a phrase as a single separator; without it, spaces within a phrase would result in empty words and double spaces.
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1)) // If the string is empty, `word.charAt(0)` returns an empty string, on which `toUpperCase()` can be used, unlike `word[0]`, which would break the code.
        .join(' ');
}

// Removes spaces at the start and end of a phrase and turns several spaces inside it into one, so extra spaces do not affect the search or reach the server.
export function removeExtraSpaces(phrase){
    return phrase.trim().replace(/\s+/g, ' ');
}

export function hasTheFormInvalidFields(filledForm){
    return filledForm.name.length === 0 || filledForm.description.length === 0 || Number.isNaN(filledForm.price) || filledForm.price <= 0;
}

// Returns a price as text for display only, so that every price in the project looks the same and the format can be changed in one place.
export function returnPriceWithTwoDecimalPlaces(price){
    return price.toFixed(2); // Round with `toFixed()` to remove floating-point tails like `299.96999999999997`.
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
        if(clickedHeaderBtn === null){
            return;
        }
        const categoryOfHeaderBtn = clickedHeaderBtn.dataset.category;
        whatToDoWithCategoryOfHeaderBtn(categoryOfHeaderBtn);
    });
}

export function attachAnEventListenerToPageBtns(whatToDoWithThePageNumber){
    pageBtnsContainer.addEventListener('click', (event) => {
        const clickedPageBtn = event.target.closest('button');
        if(clickedPageBtn === null){
            return;
        }
        const pageNumber = parseInt(clickedPageBtn.dataset.page, 10);
        whatToDoWithThePageNumber(pageNumber);
        const currentPageBtn = pageBtnsContainer.querySelector('[aria-current="page"]'); // Redrawing removes the clicked button, so the keyboard focus is moved to the new button of the current page.
        currentPageBtn.focus();
    });
}

// Sorts a copy so the original list stays unchanged (a larger `id` means a newer product).
export function sortFromNewToOld(listOfProducts){
    const sortedProducts = [...listOfProducts].sort((firstProduct, secondProduct) => secondProduct.id - firstProduct.id);
    return sortedProducts;
}

// Returns the saved token with the `Bearer` prefix, which the server expects in the `Authorization` header.
export function returnTextForTokenHeader(){
    return `Bearer ${sessionStorage.getItem(tokenLabelPhrase)}`;
}

// Returns a colon followed by the error text from the response body if the code is `400`, and an empty string for any other code, because the body is not always sent.
export async function createStringForTheToast(response){
    if(response.status === 400){
        return `: ${await response.json()}`;
    }
    return '';
}

// Returns the first index of a page, subtracting 1 from `pageNumber` because pages are counted from 1 and list indexes from 0.
function returnTheFirstIndexOnThePage(pageNumber){
    return (pageNumber - 1) * quantityOfProductsOnThePage;
}

export function returnTheProductsOfThePage(listOfProducts, pageNumber){
    const theFirstIndexOnThePage = returnTheFirstIndexOnThePage(pageNumber);
    return listOfProducts.slice(theFirstIndexOnThePage, theFirstIndexOnThePage + quantityOfProductsOnThePage);
}

function returnTheQuantityOfThePages(listOfProducts){
    return Math.ceil(listOfProducts.length / quantityOfProductsOnThePage);
}

export function renderThePageBtns(listOfProducts, numberOfTheCurrentPage){
    const theQuantityOfThePages = returnTheQuantityOfThePages(listOfProducts);
    const thePageBtnNumbers = Array.from({ length: theQuantityOfThePages }, (emptyPlace, index) => index + 1); // Adds 1 to each `index`, because positions in the list are counted starting from 0, while page numbers start from 1.
    const pageBtnHTML = thePageBtnNumbers.map((page) => {
        const ariaCurrentInTag = page === numberOfTheCurrentPage ? 'aria-current="page"' : '';
        return `<button data-page="${page}" ${ariaCurrentInTag}>${page}</button>`;
    }).join('');
    pageBtnsContainer.innerHTML = pageBtnHTML;
}

export function filterByName(listOfProducts, searchText){
    const cleanedSearchText = removeExtraSpaces(searchText.toLowerCase());
    return listOfProducts.filter((product) => product.name.toLowerCase().includes(cleanedSearchText));
}

export function filterByCategory(listOfProducts, category){
    return listOfProducts.filter((product) => product.category.toLowerCase() === category);
}

export function markTheChosenCategoryBtn(chosenCategory){
    const chosenCategoryBtn = document.querySelector(`nav [data-category="${chosenCategory}"]`);
    const markedCategoryBtn = document.querySelector(`nav [aria-current]`);
    markedCategoryBtn?.removeAttribute('aria-current'); // The old mark is removed first, so choosing the marked category again does not leave its button unmarked.
    chosenCategoryBtn?.setAttribute('aria-current', 'true');
}

// Returns the same page number if such a page exists, the number of the last page if the number is too large, and the same number if there are no pages at all.
export function returnTheNumberOfTheExistingPage(listOfProducts, pageNumber){
    const theQuantityOfThePages = returnTheQuantityOfThePages(listOfProducts);
    if(pageNumber > theQuantityOfThePages && theQuantityOfThePages > 0){
        pageNumber = theQuantityOfThePages;
    }
    return pageNumber;
}

// Replaces dangerous characters with safe ones so that text inserted into `innerHTML` is displayed as plain text.
// The ampersand (`&`) is replaced first, because the safe codes of the other characters also contain it.
export function escapeHTML(text){
    return text
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll(`'`, '&#39;');
}