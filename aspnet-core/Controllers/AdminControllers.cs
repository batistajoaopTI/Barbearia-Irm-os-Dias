using BarbeariaIrmaosDias.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BarbeariaIrmaosDias.Controllers;

[Authorize(Roles = "Admin,AdminPro")]
[Route("api/admin")]
[ApiController]
public class AdminController : ControllerBase
{
    private readonly AppDbContext _db;
    public AdminController(AppDbContext db) => _db = db;

    // Retorna clientes com planos ativos obrigatoriamente em ordem alfabética (ORDER BY Nome ASC)
    // Sem expor valores financeiros globais do dono.
    [HttpGet("planos-ativos")]
    public async Task<IActionResult> ListarPlanosAtivos()
    {
        var lista = await _db.Assinaturas
            .AsNoTracking()
            .Include(a => a.Cliente)
            .Include(a => a.Plano)
            .Where(a => a.Status == "Ativa")
            .OrderBy(a => a.Cliente.Nome)
            .Select(a => new
            {
                a.Id,
                ClienteNome = a.Cliente.Nome,
                ClienteTelefone = a.Cliente.Telefone,
                PlanoNome = a.Plano.Nome,
                DiasLabel = a.Plano.DiasLabel,
                DescontoSobrancelha = a.Plano.DescontoSobrancelha,
                a.DataRenovacao
            })
            .ToListAsync();

        return Ok(lista);
    }
}

[Authorize(Roles = "AdminPro")]
[Route("api/admin-pro")]
[ApiController]
public class AdminProController : ControllerBase
{
    private readonly AppDbContext _db;
    public AdminProController(AppDbContext db) => _db = db;

    [HttpGet("dashboard")]
    public async Task<IActionResult> ObterDashboardFinanceiro()
    {
        var mrr = await _db.Assinaturas
            .Where(a => a.Status == "Ativa")
            .SumAsync(a => a.ValorMensal);

        var receitaAvulsa = await _db.Agendamentos
            .Where(a => a.Status != "Cancelado")
            .SumAsync(a => a.ValorFinal);

        return Ok(new
        {
            Mrr = mrr,
            ReceitaAvulsa = receitaAvulsa,
            ReceitaTotal = mrr + receitaAvulsa
        });
    }
}
