// Program.cs
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using System.Security.Claims;
using System.Text;
using System.Text.RegularExpressions;

var builder = WebApplication.CreateBuilder(args);

string connectionString = builder.Configuration.GetConnectionString("ThePastryShopData") ?? throw new InvalidOperationException("There is no connection string"); // Stores the address of the database; if it is missing, the server stops.
string tokenKey = builder.Configuration["TokenKey"] ?? throw new InvalidOperationException("There is no token key"); // Stores the key required for creating and verifying the token; if it is missing, the server stops.
string adminPassword = builder.Configuration["AdminPassword"] ?? throw new InvalidOperationException("There is no password"); // Stores the administrator password; if it is missing, the server stops.
var bytesKey = Encoding.UTF8.GetBytes(tokenKey); // The signing algorithm works with bytes, not text, so the key is converted first.
var symmetricKey = new SymmetricSecurityKey(bytesKey); // The same key is used both to sign the token and to verify it.

const string adminPolicy = "OnlyForAdmin";
const string adminRole = "Admin";

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();
builder.Services.AddDbContext<AppDbContext>(options =>
{
    options.UseSqlite(connectionString);
});

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
                .AddJwtBearer(options =>
                {
                    options.TokenValidationParameters = new TokenValidationParameters
                    {
                        IssuerSigningKey = symmetricKey,
                        ValidateIssuer = false, // Only this server creates and checks the token, so the issuer is not checked.
                        ValidateAudience = false, // The token is meant only for this server, so the audience is not checked.
                    };
                });

builder.Services.AddAuthorization(options =>
{
    options.AddPolicy(adminPolicy, policy => // Only requests with a token that contains the `adminRole` role pass this policy.
    {
        policy.RequireRole(adminRole);
    });
});

builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowFrontend", policy =>
    {
        policy.WithOrigins("http://127.0.0.1:5500");
        policy.AllowAnyMethod();
        policy.AllowAnyHeader();
    });
});

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseCors("AllowFrontend");

app.UseHttpsRedirection();

app.UseAuthentication();

app.UseAuthorization();

List<ProductCardInTheCart> cart = new();

// Check the password; if the password is incorrect, respond with a 401 error; otherwise, create a token and return it with a 200 status code.
app.MapPost("/api/login", (PasswordFromFrontend passwordFromFrontend) =>
{
    if (passwordFromFrontend.Password != adminPassword)
    {
        return Results.Unauthorized();
    }
    var keyCredentials = new SigningCredentials(symmetricKey, SecurityAlgorithms.HmacSha256);
    var roleClaim = new Claim(ClaimTypes.Role, adminRole);
    var tokenDeadline = DateTime.UtcNow.AddHours(5); // Token expiry is read as UTC; the limit keeps a stolen token from working forever.
    var claimContainer = new ClaimsIdentity([roleClaim]);
    var tokenDescriptor = new SecurityTokenDescriptor
    {
        Subject = claimContainer,
        Expires = tokenDeadline,
        SigningCredentials = keyCredentials,
    };
    var tokenHandler = new JsonWebTokenHandler();
    var createdToken = tokenHandler.CreateToken(tokenDescriptor);
    return Results.Ok(createdToken);
});

// Return the list of all products from the database.
app.MapGet("/api/products", async (AppDbContext dbContext) => Results.Ok(await dbContext.Products.ToListAsync()));

// Return one product from the database by its `id`; if no such product exists, respond with a 404 error.
app.MapGet("/api/products/{id}", async (AppDbContext dbContext, int id) =>
{
    var productToReturn = await dbContext.Products.FirstOrDefaultAsync(product => product.Id == id);
    if (productToReturn != null)
    {
        return Results.Ok(productToReturn);
    }
    return Results.NotFound();
});

// Clean and validate the data from the frontend; if it is valid, create the product in the database and return it; otherwise, respond with a 400 error.
app.MapPost("/api/products", async (AppDbContext dbContext, ProductFromBody productFromBody) =>
{
    string? errorMsgOrNull = CleanTheFrontendDataAndFindTheError(productFromBody);
    if (errorMsgOrNull != null)
    {
        return Results.BadRequest(errorMsgOrNull);
    }
    var newProduct = new Product
    {
        Category = productFromBody.Category,
        Name = productFromBody.Name,
        PhotoLinks = productFromBody.PhotoLinks,
        Description = productFromBody.Description,
        Price = productFromBody.Price,
    };
    dbContext.Products.Add(newProduct);
    await dbContext.SaveChangesAsync(); // `SaveChangesAsync` saves the product prepared by `Add` to the database.
    return Results.Ok(newProduct);
}).RequireAuthorization(adminPolicy);

// Delete a product from the database by its `id` and return the deleted product; if no such product exists, respond with a 404 error.
app.MapDelete("/api/products/{id}", async (AppDbContext dbContext, int id) =>
{
    var productToDelete = await dbContext.Products.FirstOrDefaultAsync(product => product.Id == id);
    if (productToDelete != null)
    {
        dbContext.Products.Remove(productToDelete);
        await dbContext.SaveChangesAsync();
        return Results.Ok(productToDelete);
    }
    return Results.NotFound();
}).RequireAuthorization(adminPolicy);

// Clean and validate the data from the frontend; if it is valid, edit the product in the database and return it; otherwise, respond with a 400 error; if no such product exists, respond with a 404 error.
app.MapPut("/api/products/{id}", async (AppDbContext dbContext, int id, ProductFromBody productFromBody) =>
{
    string? errorMsgOrNull = CleanTheFrontendDataAndFindTheError(productFromBody);
    if (errorMsgOrNull != null)
    {
        return Results.BadRequest(errorMsgOrNull);
    }
    var productToEdit = await dbContext.Products.FirstOrDefaultAsync(product => product.Id == id);
    if (productToEdit != null)
    {
        productToEdit.Category = productFromBody.Category;
        productToEdit.Name = productFromBody.Name;
        productToEdit.PhotoLinks = productFromBody.PhotoLinks;
        productToEdit.Description = productFromBody.Description;
        productToEdit.Price = productFromBody.Price;
        await dbContext.SaveChangesAsync();
        return Results.Ok(productToEdit);
    }
    return Results.NotFound();
}).RequireAuthorization(adminPolicy);

// Update the data in the cards based on the database; remove cards for products that are no longer in the database; return the cart.
app.MapGet("/api/cart", async (AppDbContext dbContext) =>
{
    var productIds = cart.Select(cartItem => cartItem.ProductItem?.Id).ToList();
    var productsFromTheDatabase = await dbContext.Products.Where(product => productIds.Contains(product.Id)).ToListAsync();
    foreach (var cartItem in cart)
    {
        int? productId = cartItem.ProductItem?.Id;
        cartItem.ProductItem = productsFromTheDatabase.FirstOrDefault(product => product.Id == productId);
    }
    cart.RemoveAll(cartItem => cartItem.ProductItem == null);
    return Results.Ok(cart);
});

// Add a product from the database to the cart using its `id`; if the card for this product already exists, increment its quantity by one; otherwise, create a new card; if the product does not exist in the database, respond with a 404 error.
app.MapPost("/api/cart/{id}", async (AppDbContext dbContext, int id) =>
{
    var productFromTheDatabase = await dbContext.Products.FirstOrDefaultAsync(product => product.Id == id);
    if (productFromTheDatabase != null)
    {
        var productCardInTheCart = cart.FirstOrDefault(cartItem => cartItem.ProductItem?.Id == id);
        if (productCardInTheCart != null)
        {
            productCardInTheCart.Quantity++;
        }
        else
        {
            productCardInTheCart = new ProductCardInTheCart // The `productCardInTheCart` receives a new product card, so it is not `null` after the `if`/`else`.
            {
                ProductItem = productFromTheDatabase,
                Quantity = 1,
                AddedAt = DateTime.UtcNow,
                IsSelected = false,
            };
            cart.Add(productCardInTheCart); // The `cart` is a list in memory, not a database table, so `SaveChangesAsync` is not needed.
        }
        return Results.Ok(productCardInTheCart);
    }
    return Results.NotFound();
});

// Change the quantity of a product in its card in the cart and return the card; if no such card exists, respond with a 404 error; if the quantity is less than one, respond with a 400 error.
app.MapPut("/api/cart/{id}", (int id, UpdateQuantityRequest quantityRequest) =>
{
    var cardToUpdate = cart.FirstOrDefault(cartItem => cartItem.ProductItem?.Id == id);
    if (cardToUpdate != null)
    {
        if (quantityRequest.UpdateQuantity < 1)
        {
            return Results.BadRequest("Quantity must be at least 1");
        }
        cardToUpdate.Quantity = quantityRequest.UpdateQuantity;
        return Results.Ok(cardToUpdate);
    }
    return Results.NotFound();
});

// Take a value from the checkbox on the frontend and write it to `IsSelected` of the product card in the cart; return the card with the updated `IsSelected` value; if no such card exists, respond with a 404 error.
app.MapPut("/api/cart/{id}/checkbox", (int id, UpdateSelectedRequest selectedRequest) =>
{
    var cardToSelect = cart.FirstOrDefault(cartItem => cartItem.ProductItem?.Id == id);
    if (cardToSelect != null)
    {
        cardToSelect.IsSelected = selectedRequest.IsSelected;
        return Results.Ok(cardToSelect);
    }
    return Results.NotFound();
});

// Remove all selected cards from the cart after the "Buy" button is clicked, simulating a purchase; return the cart after removal.
app.MapDelete("/api/cart/checked", () =>
{
    cart.RemoveAll(cartItem => cartItem.IsSelected);
    return Results.Ok(cart);
});

// Remove one card from the cart by its `id` and return the card; if no such card exists, respond with a 404 error.
app.MapDelete("/api/cart/{id}", (int id) =>
{
    var cardToRemove = cart.FirstOrDefault(cartItem => cartItem.ProductItem?.Id == id);
    if (cardToRemove != null)
    {
        cart.Remove(cardToRemove);
        return Results.Ok(cardToRemove);
    }
    return Results.NotFound();
});

string RemoveExtraSpaces(string productInformation)
{
    return Regex.Replace(productInformation, @"\s+", " ").Trim(); // The pattern `\s+` matches any group of whitespace characters in a row; `Trim()` then removes the single space left at the start and end.
}

// Removes extra spaces in the name and description, including those between words; removes spaces at the start and end of the category and converts it to lowercase; `null` becomes an empty string so that the cleaning does not fail and the validation rejects it later.
void CleanTheFrontendData(ProductFromBody productFromBody)
{
    productFromBody.Name = RemoveExtraSpaces(productFromBody.Name ?? "");
    productFromBody.Description = RemoveExtraSpaces(productFromBody.Description ?? "");
    productFromBody.Category = productFromBody.Category?.ToLowerInvariant().Trim() ?? "";
}

// Validates the category, name, description, and price; it does not make any changes and returns the text of the first error found, or `null` if there are no errors.
string? FindTheErrorInData(ProductFromBody productFromBody)
{
    var allowedCategories = new List<string> { "cake", "pastry", "cookie" };
    if (!allowedCategories.Contains(productFromBody.Category))
    {
        return $"You must choose the correct category: {string.Join(", ", allowedCategories)}";
    }
    if (string.IsNullOrWhiteSpace(productFromBody.Name))
    {
        return "Product name must not be empty";
    }
    if (string.IsNullOrWhiteSpace(productFromBody.Description))
    {
        return "Product description must not be empty";
    }
    if (productFromBody.Price <= 0)
    {
        return "Product price must not be 0 or less";
    }
    return null;
}

// Cleans the data and then checks it, since the validation expects already cleaned values.
string? CleanTheFrontendDataAndFindTheError(ProductFromBody productFromBody)
{
    CleanTheFrontendData(productFromBody);
    return FindTheErrorInData(productFromBody);
}

app.Run();

// Product data sent by the frontend in the request body.
public class ProductFromBody
{
    public string Category { get; set; } = "";
    public string Name { get; set; } = "";
    public List<string> PhotoLinks { get; set; } = new();
    public string Description { get; set; } = "";
    public decimal Price { get; set; }
}

// New quantity for a product card in the cart, sent by the frontend.
public class UpdateQuantityRequest
{
    public int UpdateQuantity { get; set; }
}

// New checkbox state for a product card in the cart, sent by the frontend.
public class UpdateSelectedRequest
{
    public bool IsSelected { get; set; }
}

// Password sent by the frontend upon login.
public class PasswordFromFrontend
{
    public string Password { get; set; } = "";
}