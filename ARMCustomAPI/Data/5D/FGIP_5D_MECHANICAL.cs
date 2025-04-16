using System.ComponentModel.DataAnnotations;

namespace ARMCustomAPI.Data._5D
{
    public class FGIP_5D_MECHANICAL
    {
        [Key] public string? OBID { get; set; }
        public string? OBJUID { get; set; }
        public string? CONFIG { get; set; }
        public string? ARM5DObjMechanicalDiscipline { get; set; }
        public string? ARM5DObjMechanicalCategories { get; set; }
        public string? ARM5DObjMechanicalItemNo { get; set; }
        public string? ARM5DObjMechanicalServiceName { get; set; }
        public string? ARM5DObjMechanicalMaterialCost { get; set; }
        public string? ARM5DObjMechanicalInstallationCost { get; set; }
        public string? ARM5DObjMechanicalTotalCost { get; set; }
        public string? ARM5DObjMechanicalRatio { get; set; }
        public string? ARM5DObjMechanical3DMatching { get; set; }
    }
}
