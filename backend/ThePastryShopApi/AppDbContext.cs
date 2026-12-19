// AppDbContext.cs
using Microsoft.EntityFrameworkCore;

// Connection between the application and the SQLite database with the table of products.
public class AppDbContext : DbContext
{
    public DbSet<Product> Products { get; set; }

    protected override void OnConfiguring(DbContextOptionsBuilder optionsBuilder)
    {
        optionsBuilder.UseSqlite("Data Source=pastryshop.db"); // Database type SQLite and the file `pastryshop.db` containing the data.
    }
}