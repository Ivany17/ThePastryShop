// AppDbContext.cs
using Microsoft.EntityFrameworkCore;

// Connection between the application and the SQLite database with the table of products.
public class AppDbContext(DbContextOptions<AppDbContext> dbContextOptions) : DbContext(dbContextOptions)
{
    public DbSet<Product> Products { get; set; }
}