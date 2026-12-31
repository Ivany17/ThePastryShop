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
const string allowFrontendPolicy = "AllowFrontend";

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
    options.AddPolicy(allowFrontendPolicy, policy =>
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

app.UseCors(allowFrontendPolicy);

app.UseAuthentication();

app.UseAuthorization();

List<ProductCardInTheCart> cart = [];

// Check the password; if the password is incorrect, respond with a 401 error; otherwise, create a token and return it with a 200 status code.
app.MapPost("/api/login", (LoginRequest loginRequest) =>
{
    if (loginRequest.Password != adminPassword)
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

// If no product with this `id` exists, respond with a 404 error; otherwise, return the product from the database.
app.MapGet("/api/products/{id}", async (AppDbContext dbContext, int id) =>
{
    var productToReturn = await dbContext.Products.FirstOrDefaultAsync(product => product.Id == id);
    if (productToReturn != null)
    {
        return Results.Ok(productToReturn);
    }
    return Results.NotFound();
});

// Clean and validate the data from the frontend; if it is invalid, respond with a 400 error; otherwise, create the product in the database and return it with a 201 status code.
app.MapPost("/api/products", async (AppDbContext dbContext, ProductRequest productRequest) =>
{
    string? errorMsgOrNull = CleanTheFrontendDataAndFindTheError(productRequest);
    if (errorMsgOrNull != null)
    {
        return Results.BadRequest(errorMsgOrNull);
    }
    var newProduct = new Product
    {
        Category = productRequest.Category,
        Name = productRequest.Name,
        PhotoLinks = productRequest.PhotoLinks,
        Description = productRequest.Description,
        Price = productRequest.Price,
    };
    dbContext.Products.Add(newProduct);
    await dbContext.SaveChangesAsync();
    return Results.Created($"/api/products/{newProduct.Id}", newProduct);
}).RequireAuthorization(adminPolicy);

// Find the product by its `id`; if no such product exists, respond with a 404 error; otherwise, delete it from the database and return it.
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

// Clean and validate the data from the frontend; if it is invalid, respond with a 400 error; if no such product exists, respond with a 404 error; otherwise, edit the product in the database and return it.
app.MapPut("/api/products/{id}", async (AppDbContext dbContext, int id, ProductRequest productRequest) =>
{
    string? errorMsgOrNull = CleanTheFrontendDataAndFindTheError(productRequest);
    if (errorMsgOrNull != null)
    {
        return Results.BadRequest(errorMsgOrNull);
    }
    var productToEdit = await dbContext.Products.FirstOrDefaultAsync(product => product.Id == id);
    if (productToEdit != null)
    {
        productToEdit.Category = productRequest.Category;
        productToEdit.Name = productRequest.Name;
        productToEdit.PhotoLinks = productRequest.PhotoLinks;
        productToEdit.Description = productRequest.Description;
        productToEdit.Price = productRequest.Price;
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

// Find the product by its `id`; if it does not exist in the database, respond with a 404 error; otherwise, increase the quantity in its card or create a new card, and return the card.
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
            };
            cart.Add(productCardInTheCart); // The `cart` is a list in memory, not a database table, so `SaveChangesAsync` is not needed.
        }
        return Results.Ok(productCardInTheCart);
    }
    return Results.NotFound();
});

// Find the card by its `id`; if no such card exists, respond with a 404 error; if the quantity is less than one, respond with a 400 error; otherwise, change the quantity and return the card.
app.MapPut("/api/cart/{id}", (int id, UpdateQuantityRequest quantityRequest) =>
{
    var cardToUpdate = cart.FirstOrDefault(cartItem => cartItem.ProductItem?.Id == id);
    if (cardToUpdate != null)
    {
        if (quantityRequest.Quantity < 1)
        {
            return Results.BadRequest("Quantity must be at least 1");
        }
        cardToUpdate.Quantity = quantityRequest.Quantity;
        return Results.Ok(cardToUpdate);
    }
    return Results.NotFound();
});

// Find the card by its `id`; if no such card exists, respond with a 404 error; otherwise, write the checkbox value to `IsSelected` and return the card.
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

// Remove all selected cards from the cart, simulating a purchase; return the cart after removal.
app.MapDelete("/api/cart/checked", () =>
{
    cart.RemoveAll(cartItem => cartItem.IsSelected);
    return Results.Ok(cart);
});

// Find the card by its `id`; if no such card exists, respond with a 404 error; otherwise, remove it from the cart and return it.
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

// Replaces every group of whitespace characters with one space and removes spaces at the start and end.
string RemoveExtraSpaces(string productInformation)
{
    return Regex.Replace(productInformation, @"\s+", " ").Trim();
}

// Removes extra spaces in the name and description, including those between words; removes spaces at the start and end of the category and converts it to lowercase; `null` becomes an empty string so that the cleaning does not fail and the validation rejects it later.
void CleanTheFrontendData(ProductRequest productRequest)
{
    productRequest.Name = RemoveExtraSpaces(productRequest.Name ?? "");
    productRequest.Description = RemoveExtraSpaces(productRequest.Description ?? "");
    productRequest.Category = productRequest.Category?.ToLowerInvariant().Trim() ?? "";
}

// Validates the category, name, description, and price; it does not make any changes and returns the text of the first error found, or `null` if there are no errors.
string? FindTheErrorInData(ProductRequest productRequest)
{
    const int nameLimit = 60;
    const int descriptionLimit = 300;
    const int priceLimit = 100000;
    List<string> allowedCategories = ["cake", "pastry", "cookie"];
    if (!allowedCategories.Contains(productRequest.Category))
    {
        return $"You must choose the correct category: {string.Join(", ", allowedCategories)}";
    }
    if (string.IsNullOrWhiteSpace(productRequest.Name))
    {
        return "Product name must not be empty";
    }
    if (string.IsNullOrWhiteSpace(productRequest.Description))
    {
        return "Product description must not be empty";
    }
    if (productRequest.Price <= 0)
    {
        return "Product price must not be 0 or less";
    }
    if (productRequest.Name.Length > nameLimit)
    {
        return $"Product name must not be longer than {nameLimit} characters";
    }
    if (productRequest.Description.Length > descriptionLimit)
    {
        return $"Product description must not be longer than {descriptionLimit} characters";
    }
    if (productRequest.Price > priceLimit)
    {
        return $"Product price must not be greater than {priceLimit}";
    }
    return null;
}

// Cleans the data and then checks it, since the validation expects already cleaned values.
string? CleanTheFrontendDataAndFindTheError(ProductRequest productRequest)
{
    CleanTheFrontendData(productRequest);
    return FindTheErrorInData(productRequest);
}

app.Run();