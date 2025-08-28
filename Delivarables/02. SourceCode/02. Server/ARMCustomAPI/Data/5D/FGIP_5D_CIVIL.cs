using System.ComponentModel.DataAnnotations;

namespace ARMCustomAPI.Data._5D
{
    public class FGIP_5D_CIVIL
    {
        [Key] public string? OBID { get; set; }
        public string? OBJUID { get; set; }
        public string? CONFIG { get; set; }
        public string? ARM5DObjCivilDiscipline { get; set; }
        public string? ARM5DObjCivilCode { get; set; }
        public string? ARM5DObjCivilCWPCode { get; set; }
        public string? ARM5DObjCivilCategories { get; set; }
        public string? ARM5DObjCivilConsistencyTag { get; set; }
        public string? ARM5DObjCivilName { get; set; }
        public string? ARM5DObjCivilConcreteVolume { get; set; }
        public string? ARM5DObjCivilFabUnitCost { get; set; }
        public string? ARM5DObjCivilConstructionUnitCost { get; set; }
        public string? ARM5DObjCivilFabCost { get; set; }
        public string? ARM5DObjCivilInstallationCost { get; set; }
        public string? ARM5DObjCivilTotalCost { get; set; }
        public string? ARM5DObjCivilRatio { get; set; }
    }
}
