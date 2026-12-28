using Microsoft.AspNetCore.Identity;

namespace BarbeariaIrmaosDias.Models;

public class ApplicationUser : IdentityUser
{
    public string Nome { get; set; } = string.Empty;
    public string Telefone { get; set; } = string.Empty;
    public DateTime CriadoEm { get; set; } = DateTime.UtcNow;

    public ICollection<Assinatura> Assinaturas { get; set; } = new List<Assinatura>();
    public ICollection<Agendamento> Agendamentos { get; set; } = new List<Agendamento>();
}

public class Barbeiro
{
    public int Id { get; set; }
    public string Nome { get; set; } = string.Empty;
    public string Especialidade { get; set; } = string.Empty;
    public string Bio { get; set; } = string.Empty;
    public string FotoUrl { get; set; } = string.Empty;
    public TimeSpan HorarioInicio { get; set; } = new(9, 0, 0);
    public TimeSpan HorarioFim { get; set; } = new(20, 0, 0);
    public bool Ativo { get; set; } = true;
}

public class Servico
{
    public int Id { get; set; }
    public string Nome { get; set; } = string.Empty;
    public string Categoria { get; set; } = "Cabelo"; // Cabelo, Barba, Combo, Extra
    public int DuracaoMin { get; set; } = 30;
    public decimal Preco { get; set; }
    public bool Ativo { get; set; } = true;
}

public class Plano
{
    public int Id { get; set; }
    public string Categoria { get; set; } = "Cabelo"; // Cabelo, Cabelo + Barba, Barba
    public string Tier { get; set; } = "White";       // White, Silver, Black
    public string Nome { get; set; } = string.Empty;
    public decimal PrecoMensal { get; set; }
    public string DiasPermitidosCsv { get; set; } = "1,2"; // DayOfWeek: 1=Seg .. 6=Sáb
    public string DiasLabel { get; set; } = string.Empty;
    public bool IncluiCabelo { get; set; }
    public bool IncluiBarba { get; set; }
    public int DescontoSobrancelha { get; set; }
    public int DescontoExtras { get; set; }
}

public class Assinatura
{
    public int Id { get; set; }
    public string ApplicationUserId { get; set; } = string.Empty;
    public ApplicationUser Cliente { get; set; } = null!;
    public int PlanoId { get; set; }
    public Plano Plano { get; set; } = null!;
    public string Status { get; set; } = "Ativa"; // Ativa, Pendente, Cancelada
    public DateOnly DataInicio { get; set; }
    public DateOnly DataRenovacao { get; set; }
    public decimal ValorMensal { get; set; }
}

public class Agendamento
{
    public int Id { get; set; }
    public string? ApplicationUserId { get; set; }
    public ApplicationUser? Cliente { get; set; }
    public string ClienteNome { get; set; } = string.Empty;
    public string ClienteTelefone { get; set; } = string.Empty;
    public int BarbeiroId { get; set; }
    public Barbeiro Barbeiro { get; set; } = null!;
    public int ServicoId { get; set; }
    public Servico Servico { get; set; } = null!;
    public DateOnly Data { get; set; }
    public TimeSpan Horario { get; set; }
    public int DuracaoMin { get; set; }
    public decimal ValorOriginal { get; set; }
    public decimal DescontoAplicado { get; set; }
    public decimal ValorFinal { get; set; }
    public bool CobertoPeloPlano { get; set; }
    public string Status { get; set; } = "Confirmado"; // Confirmado, Concluido, Cancelado
}
