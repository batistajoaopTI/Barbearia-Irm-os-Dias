using BarbeariaIrmaosDias.Models;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace BarbeariaIrmaosDias.Data;

public class AppDbContext : IdentityDbContext<ApplicationUser>
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<Barbeiro> Barbeiros => Set<Barbeiro>();
    public DbSet<Servico> Servicos => Set<Servico>();
    public DbSet<Plano> Planos => Set<Plano>();
    public DbSet<Assinatura> Assinaturas => Set<Assinatura>();
    public DbSet<Agendamento> Agendamentos => Set<Agendamento>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);

        builder.Entity<Plano>().HasData(
            new Plano { Id = 1, Categoria = "Cabelo", Tier = "White", Nome = "Cabelo · Plano White", PrecoMensal = 64.90m, DiasPermitidosCsv = "1,2", DiasLabel = "Segunda a terça", IncluiCabelo = true, DescontoSobrancelha = 30, DescontoExtras = 5 },
            new Plano { Id = 2, Categoria = "Cabelo", Tier = "Silver", Nome = "Cabelo · Plano Silver", PrecoMensal = 84.90m, DiasPermitidosCsv = "1,2,3,4", DiasLabel = "Segunda a quinta", IncluiCabelo = true, DescontoSobrancelha = 50, DescontoExtras = 10 },
            new Plano { Id = 3, Categoria = "Cabelo", Tier = "Black", Nome = "Cabelo · Plano Black", PrecoMensal = 99.90m, DiasPermitidosCsv = "1,2,3,4,5,6", DiasLabel = "Segunda a sábado", IncluiCabelo = true, DescontoSobrancelha = 100, DescontoExtras = 15 },
            new Plano { Id = 4, Categoria = "Cabelo + Barba", Tier = "White", Nome = "Cabelo + Barba · Plano White", PrecoMensal = 119.90m, DiasPermitidosCsv = "1,2", DiasLabel = "Segunda a terça", IncluiCabelo = true, IncluiBarba = true, DescontoSobrancelha = 30, DescontoExtras = 5 },
            new Plano { Id = 5, Categoria = "Cabelo + Barba", Tier = "Silver", Nome = "Cabelo + Barba · Plano Silver", PrecoMensal = 139.90m, DiasPermitidosCsv = "1,2,3,4", DiasLabel = "Segunda a quinta", IncluiCabelo = true, IncluiBarba = true, DescontoSobrancelha = 50, DescontoExtras = 10 },
            new Plano { Id = 6, Categoria = "Cabelo + Barba", Tier = "Black", Nome = "Cabelo + Barba · Plano Black", PrecoMensal = 159.90m, DiasPermitidosCsv = "1,2,3,4,5,6", DiasLabel = "Segunda a sábado", IncluiCabelo = true, IncluiBarba = true, DescontoSobrancelha = 100, DescontoExtras = 15 },
            new Plano { Id = 7, Categoria = "Barba", Tier = "White", Nome = "Barba · Plano White", PrecoMensal = 54.90m, DiasPermitidosCsv = "1,2,3", DiasLabel = "Segunda a quarta", IncluiBarba = true, DescontoSobrancelha = 0, DescontoExtras = 5 },
            new Plano { Id = 8, Categoria = "Barba", Tier = "Black", Nome = "Barba · Plano Black", PrecoMensal = 79.90m, DiasPermitidosCsv = "1,2,3,4,5,6", DiasLabel = "Segunda a sábado", IncluiBarba = true, DescontoSobrancelha = 0, DescontoExtras = 15 }
        );
    }
}
