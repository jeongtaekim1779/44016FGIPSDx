using System.ComponentModel.DataAnnotations;

namespace ARMCustomAPI.Data._5D
{
    public class FGIP_5D_PIPING
    {
        [Key]  public string? OBID { get; set; }
        public string? OBJUID { get; set; }
        public string? CONFIG { get; set; }
        public string? ARM5DObjPipingDiscipline { get; set; }
        public string? ARM5DObjPipingCategories { get; set; }
        public string? ARM5DObjPipingCWPCode { get; set; }
        public string? ARM5DObjPipingBookNo { get; set; }
        public string? ARM5DObjPipingISONo { get; set; }
        public string? ARM5DObjPipeline { get; set; }
        public string? ARM5DObjPipingPipeRun { get; set; }
        public string? ARM5DObjPipingName { get; set; }
        public string? ARM5DObjPipingLength { get; set; }
        public string? ARM5DObjPipingDryWeight { get; set; }
        public string? ARM5DObjPipingNPD { get; set; }
        public string? ARM5DObjPipingSpool { get; set; }
        public string? ARM5DObjPipingWeldNo { get; set; }
        public string? ARM5DObjPipingSupportAssembly { get; set; }
        public string? ARM5DObjPipingMaterialUnitCost { get; set; }
        public string? ARM5DObjPipingFabUnitCost { get; set; }
        public string? ARM5DObjPipingInstallationUnitCost { get; set; }
        public string? ARM5DObjPipingMaterialCost { get; set; }
        public string? ARM5DObjPipingFabCost { get; set; }
        public string? ARM5DObjPipingInstallationCost { get; set; }
        public string? ARM5DObjPipingTotalCost { get; set; }
        public string? ARM5DObjPipingRatio { get; set; }
    }
}
