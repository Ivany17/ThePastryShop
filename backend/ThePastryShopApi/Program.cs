//Program.cs
var builder = WebApplication.CreateBuilder(args);

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();
builder.Services.AddDbContext<AppDbContext>();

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

List<ProductCardInTheCart> cart = new();

// Return the list of all products from the database.
app.MapGet("/api/products", (AppDbContext dbContext) => Results.Ok(dbContext.Products));

// Return one product from the database by its `id`; if no such product exists, return a 404 error.
app.MapGet("/api/products/{id}", (AppDbContext dbContext, int id) =>
{
    var getOneProduct = dbContext.Products.FirstOrDefault(product => product.Id == id);
    if (getOneProduct != null)
    {
        return Results.Ok(getOneProduct);
    }
    return Results.NotFound();
});

// Clean and validate the data from the frontend; if it is valid, create the product in the database and return it; otherwise, respond with a 400 error.
app.MapPost("/api/products", async (AppDbContext dbContext, ProductFromBody productFromBody) =>
{
    string? errorMsgOrNull = FindErrorAndCleanFrontendData(productFromBody);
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
});

// Delete a product from the database by its `id` and return the deleted product; if no such product exists, respond with a 404 error.
app.MapDelete("/api/products/{id}", async (AppDbContext dbContext, int id) =>
{
    var deleteOneProduct = dbContext.Products.FirstOrDefault(product => product.Id == id);
    if (deleteOneProduct != null)
    {
        dbContext.Products.Remove(deleteOneProduct);
        await dbContext.SaveChangesAsync();
        return Results.Ok(deleteOneProduct);
    }
    return Results.NotFound();
});

// Clean and validate the data from the frontend; if it is valid, edit the product in the database and return it; otherwise, respond with a 400 error; if no such product exists, respond with a 404 error.
app.MapPut("/api/products/{id}", async (AppDbContext dbContext, int id, ProductFromBody productFromBody) =>
{
    string? errorMsgOrNull = FindErrorAndCleanFrontendData(productFromBody);
    if (errorMsgOrNull != null)
    {
        return Results.BadRequest(errorMsgOrNull);
    }
    var editOneProduct = dbContext.Products.FirstOrDefault(product => product.Id == id);
    if (editOneProduct != null)
    {
        editOneProduct.Name = productFromBody.Name;
        editOneProduct.Category = productFromBody.Category;
        editOneProduct.Description = productFromBody.Description;
        editOneProduct.Price = productFromBody.Price;
        editOneProduct.PhotoLinks = productFromBody.PhotoLinks;
        await dbContext.SaveChangesAsync();
        return Results.Ok(editOneProduct);
    }
    return Results.NotFound();
});

// Remove cards from the cart for products that are no longer in the database; update the data in the remaining cards based on the database; return the cart.
app.MapGet("/api/cart", (AppDbContext dbContext) =>
{
    cart.RemoveAll(cartItem =>
    {
        int? productId = cartItem.ProductItem?.Id;
        return !dbContext.Products.Any(product => product.Id == productId);
    });
    foreach (var cartItem in cart)
    {
        int? productId = cartItem.ProductItem?.Id;
        cartItem.ProductItem = dbContext.Products.FirstOrDefault(product => product.Id == productId);
    }
    return Results.Ok(cart);
});

// Add a product from the database to the cart using its `id`; if the card for this product already exists, increment its quantity by one; otherwise, create a new card; if the product does not exist in the database, return a 404 error.
app.MapPost("/api/cart/{id}", (AppDbContext dbContext, int id) =>
{
    var productFromTheDatabase = dbContext.Products.FirstOrDefault(product => product.Id == id);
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
                AddedAt = DateTime.Now,
                IsSelected = false,
            };
            cart.Add(productCardInTheCart); // The `cart` is a list, while `SaveChangesAsync` is only needed for the database.
        }
        return Results.Ok(productCardInTheCart);
    }
    return Results.NotFound();
});

// Change the quantity of a product in its card in the cart and return the card; if the quantity is less than one, respond with a 400 error; if no such card exists, respond with a 404 error.
app.MapPut("/api/cart/{id}", (int id, UpdateQuantityRequest quantityRequest) =>
{
    var updateCardInTheCart = cart.FirstOrDefault(cartItem => cartItem.ProductItem?.Id == id);
    if (updateCardInTheCart != null)
    {
        if (quantityRequest.UpdateQuantity < 1)
        {
            return Results.BadRequest("Quantity must be at least 1");
        }
        updateCardInTheCart.Quantity = quantityRequest.UpdateQuantity;
        return Results.Ok(updateCardInTheCart);
    }
    return Results.NotFound();
});

// Take a value from the checkbox on the frontend and write it to `IsSelected` of the product card in the cart; return the card with the updated `IsSelected` value; if no such card exists, respond with a 404 error.
app.MapPut("/api/cart/{id}/checkbox", (int id, UpdateSelectedRequest selectedRequest) =>
{
    var selectCardInTheCart = cart.FirstOrDefault(cartItem => cartItem.ProductItem?.Id == id);
    if (selectCardInTheCart != null)
    {
        selectCardInTheCart.IsSelected = selectedRequest.IsSelected;
        return Results.Ok(selectCardInTheCart);
    }
    return Results.NotFound();
});

// Remove all selected cards from the cart after the "Buy" button is clicked, simulating a purchase; return the cart after deletion.
app.MapDelete("/api/cart/checked", () =>
{
    cart.RemoveAll(cartItem => cartItem.IsSelected);
    return Results.Ok(cart);
});

// Remove one card from the cart by its `id` and return the card; if no such card exists, respond with a 404 error.
app.MapDelete("/api/cart/{id}", (int id) =>
{
    var removeCardFromTheCart = cart.FirstOrDefault(cartItem => cartItem.ProductItem?.Id == id);
    if (removeCardFromTheCart != null)
    {
        cart.Remove(removeCardFromTheCart);
        return Results.Ok(removeCardFromTheCart);
    }
    return Results.NotFound();
});

// Cleans extra spaces in the name and description; cleans extra spaces in the category and converts it to lowercase; `null` becomes an empty string so that `Trim()` does not fail and the validation rejects it later.
void CleanTheFrontendData(ProductFromBody productFromBody)
{
    productFromBody.Name = productFromBody.Name?.Trim() ?? "";
    productFromBody.Description = productFromBody.Description?.Trim() ?? "";
    productFromBody.Category = productFromBody.Category?.ToLower().Trim() ?? "";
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
string? FindErrorAndCleanFrontendData(ProductFromBody productFromBody)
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
    public List<string> PhotoLinks { get; set; } = new List<string>();
    public string Description { get; set; } = "";
    public decimal Price { get; set; }
}

// New quantity of the product in the product card in the cart sent by the frontend.
public class UpdateQuantityRequest
{
    public int UpdateQuantity { get; set; }
}

// The current state of the checkbox from the product card in the cart sent by the frontend.
public class UpdateSelectedRequest
{
    public bool IsSelected { get; set; }
}