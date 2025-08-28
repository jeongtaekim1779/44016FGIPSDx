using System.ComponentModel.DataAnnotations;

namespace ARMCustomAPI.Data
{
    public class DATAOBJPR
    {
        [Key] public string OBID { get; set; } = null!;
        public string? OBJOBID { get; set; }
        public string? INTERFACEOBID { get; set; }
        public string? PROPERTYDEFUID { get; set; }
        public string? STRVALUE { get; set; }
        public string? UOM { get; set; }
        public double? FLTVALUE { get; set; }
        public string? EXTENDEDIND { get; set; }
        public string? CREATIONDATE { get; set; }
        public string? TERMINATIONDATE { get; set; }
        public string? CREATIONUSER { get; set; }
        public string? TERMINATIONUSER { get; set; }
        public string? SOURCEDOMAINUID { get; set; }
    }
}
