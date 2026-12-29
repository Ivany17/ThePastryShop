// RequestClasses.cs
// Product data sent by the frontend in the request body.
public class ProductRequest
{
    public string Category { get; set; } = "";
    public string Name { get; set; } = "";
    public List<string> PhotoLinks { get; set; } = [];
    public string Description { get; set; } = "";
    public decimal Price { get; set; }
}

// New quantity for a product card in the cart, sent by the frontend.
public class UpdateQuantityRequest
{
    public int Quantity { get; set; }
}

// New checkbox state for a product card in the cart, sent by the frontend.
public class UpdateSelectedRequest
{
    public bool IsSelected { get; set; }
}

// Password sent by the frontend upon login.
public class LoginRequest
{
    public string Password { get; set; } = "";
}