// ProductCardInTheCart.cs
public class ProductCardInTheCart
{
    public Product? ProductItem { get; set; } // If the product is not found in the database, `FirstOrDefault` returns `null`.
    public DateTime AddedAt { get; set; }
    public int Quantity { get; set; }
    public bool IsSelected { get; set; } = false;
}