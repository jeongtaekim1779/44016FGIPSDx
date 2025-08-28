using System.ComponentModel.DataAnnotations;

namespace ARMCustomAPI.Data._5D
{
    public class FGIP_5D_TAG
    {
        [Key] public string? OBID { get; set; }
        public string? OBJUID { get; set; }
        public string? CONFIG { get; set; }
        public string? Name { get; set; }
        public string? Description { get; set; }
        public string? SDAItemClassification { get; set; }
        public string? ARMTagDiscipline { get; set; }
        public string? ARMSENADiscipline { get; set; }
        public string? CreationDate { get; set; }
        public string? LastUpdateDate { get; set; }
        public string? ARM5DDISCIPLINE { get; set; }
        public string? ARM5DCATEGORIES { get; set; }
    }
}
