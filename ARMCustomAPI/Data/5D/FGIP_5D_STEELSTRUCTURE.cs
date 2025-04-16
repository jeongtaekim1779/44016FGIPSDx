using System.ComponentModel.DataAnnotations;

namespace ARMCustomAPI.Data._5D
{
    public class FGIP_5D_STEELSTRUCTURE
    {
        [Key]  public string? OBID { get; set; }
        public string? OBJUID { get; set; }
        public string? CONFIG { get; set; }
        public string? ARM5DObjSteelStructureDiscipline { get; set; }
        public string? ARM5DObjSteelStructureCategories { get; set; }
        public string? ARM5DObjSteelStructureConsistencyTag { get; set; }
        public string? ARM5DObjSteelStructureDryWeight_kg { get; set; }
        public string? ARM5DObjSteelStructureDryWeight_ton { get; set; }
        public string? ARM5DObjSteelStructureFabUnitCost { get; set; }
        public string? ARM5DObjSteelStructureConstructionUnitCost { get; set; }
        public string? ARM5DObjSteelStructureFabCost { get; set; }
        public string? ARM5DObjSteelStructureInstallationCost { get; set; }
        public string? ARM5DObjSteelStructureTotalCost { get; set; }
        public string? ARM5DObjSteelStructureRatio { get; set; }
    }
}
