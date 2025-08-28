using System.ComponentModel.DataAnnotations;

namespace ARMCustomAPI.Data
{
    public class DATAREL
    {
        [Key] public string OBID { get; set; } = null!;
        public string? OBJUID { get; set; }
        public string? DOMAINUID { get; set; }
        public string? UID1 { get; set; }
        public string? DOMAINUID1 { get; set; }
        public string? UID2 { get; set; }
        public string? DOMAINUID2 { get; set; }
        public string? DEFUID { get; set; }
        public string? CONFIG { get; set; }
        public string? CREATIONDATE { get; set; }
        public string? LASTUPDATED { get; set; }
        public string? TERMINATIONDATE { get; set; }
        public string? CREATIONUSER { get; set; }
        public string? TERMINATIONUSER { get; set; }
        public string? CLAIMEDTOCONFIGS { get; set; }
        public string? MARKEDFORREMOVAL { get; set; }
    }
}
