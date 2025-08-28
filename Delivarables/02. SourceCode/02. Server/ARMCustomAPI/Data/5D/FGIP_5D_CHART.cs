using System.ComponentModel.DataAnnotations;

namespace ARMCustomAPI.Data._5D
{
    public class FGIP_5D_CHART
    {
        [Key] public string? OBID { get; set; }
        public string? CONFIG { get; set; }
        public string? DISCIPLINE { get; set; }
        public string? CATEGORY { get; set; }
        public float? VALUE { get; set; }
        public string? TEXT { get; set; }
    }
}
