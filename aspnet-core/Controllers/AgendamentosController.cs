using BarbeariaIrmaosDias.Data;
using BarbeariaIrmaosDias.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

namespace BarbeariaIrmaosDias.Controllers;

public record CriarAgendamentoDto(
    int BarbeiroId,
    int ServicoId,
    DateOnly Data,
    TimeSpan Horario,
    string ClienteNome,
    string ClienteTelefone,
    bool UsarPlano = true);

[Route("api/agendamentos")]
[ApiController]
public class AgendamentosController : ControllerBase
{
    private readonly AppDbContext _db;
    public AgendamentosController(AppDbContext db) => _db = db;

    [HttpPost]
    public async Task<IActionResult> Criar([FromBody] CriarAgendamentoDto dto)
    {
        if (dto.Data.DayOfWeek == DayOfWeek.Sunday)
            return BadRequest(new { error = "A barbearia não funciona aos domingos." });

        var servico = await _db.Servicos.FindAsync(dto.ServicoId);
        var barbeiro = await _db.Barbeiros.FindAsync(dto.BarbeiroId);
        if (servico is null || barbeiro is null)
            return NotFound(new { error = "Barbeiro ou serviço inválido." });

        var inicio = dto.Horario;
        var fim = inicio.Add(TimeSpan.FromMinutes(servico.DuracaoMin));

        // Validação de conflito de agenda no back-end
        var existentes = await _db.Agendamentos
            .Where(a => a.BarbeiroId == dto.BarbeiroId && a.Data == dto.Data && a.Status != "Cancelado")
            .ToListAsync();

        var conflito = existentes.Any(a =>
        {
            var aFim = a.Horario.Add(TimeSpan.FromMinutes(a.DuracaoMin));
            return inicio < aFim && fim > a.Horario;
        });

        if (conflito)
            return Conflict(new { error = "Horário já reservado para este barbeiro." });

        decimal valorFinal = servico.Preco;
        decimal desconto = 0;
        bool coberto = false;
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);

        // Validação das regras do plano ativo (dias da semana permitidos)
        if (!string.IsNullOrEmpty(userId) && dto.UsarPlano)
        {
            var assinatura = await _db.Assinaturas
                .Include(a => a.Plano)
                .FirstOrDefaultAsync(a => a.ApplicationUserId == userId && a.Status == "Ativa");

            if (assinatura is not null)
            {
                var diasPermitidos = assinatura.Plano.DiasPermitidosCsv
                    .Split(',')
                    .Select(int.Parse)
                    .ToHashSet();

                var diaSemanaNumero = (int)dto.Data.DayOfWeek;
                var cobreCabelo = servico.Categoria == "Cabelo" && assinatura.Plano.IncluiCabelo;
                var cobreBarba = servico.Categoria == "Barba" && assinatura.Plano.IncluiBarba;

                if ((cobreCabelo || cobreBarba) && !diasPermitidos.Contains(diaSemanaNumero))
                {
                    return BadRequest(new
                    {
                        error = $"Seu {assinatura.Plano.Nome} permite agendamento apenas de {assinatura.Plano.DiasLabel}."
                    });
                }

                if (cobreCabelo || cobreBarba)
                {
                    coberto = true;
                    desconto = servico.Preco;
                    valorFinal = 0;
                }
            }
        }

        var agendamento = new Agendamento
        {
            ApplicationUserId = userId,
            ClienteNome = dto.ClienteNome,
            ClienteTelefone = dto.ClienteTelefone,
            BarbeiroId = dto.BarbeiroId,
            ServicoId = dto.ServicoId,
            Data = dto.Data,
            Horario = dto.Horario,
            DuracaoMin = servico.DuracaoMin,
            ValorOriginal = servico.Preco,
            DescontoAplicado = desconto,
            ValorFinal = valorFinal,
            CobertoPeloPlano = coberto,
            Status = "Confirmado"
        };

        _db.Agendamentos.Add(agendamento);
        await _db.SaveChangesAsync();

        return CreatedAtAction(nameof(Criar), new { id = agendamento.Id }, agendamento);
    }
}
