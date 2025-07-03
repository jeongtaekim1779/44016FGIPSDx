using System.ComponentModel.DataAnnotations;

namespace ARMCustomAPI.Data
{
    public class DATAOBJ
    {
        [Key] public string? OBID { get; set; }
        public string? DOMAINUID { get; set; }
        public string? OBJUID { get; set; }
        public string? OBJNAME { get; set; }
        public string? OBJDEFUID { get; set; }
        public string? CONFIG { get; set; }
        public string? CREATIONDATE { get; set; }
        public string? LASTUPDATED { get; set; }
        public string? TERMINATIONDATE { get; set; }
        public string? CREATIONUSER { get; set; }
        public string? TERMINATIONUSER { get; set; }
        public string? UNIQUEKEY { get; set; }
        public string? CLAIMEDTOCONFIGS { get; set; }
        public string? MARKEDFORREMOVAL { get; set; }
        public string? DESCRIPTION { get; set; }
        public string? SPFREVSTATE { get; set; }
        public string? ORIGINATINGORGNAME { get; set; }
        public string? SPFREVUNDERCHANGEINSAMECONFIG { get; set; }
        public string? SPFISDOCVERSIONSUPERSEDED { get; set; }
        public string? SDAORIGINATORSDOCNAME { get; set; }
        public string? SECURITYCODENAME { get; set; }
    }
}
