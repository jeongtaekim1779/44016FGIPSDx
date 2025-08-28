using ARMCustomAPI.Data;
using ARMCustomAPI.Data._5D;
using Microsoft.EntityFrameworkCore;

namespace ARMCustomAPI.Services._5D
{
    public class Piping5DDataService
    {
        private const string DISCIPLINE_PIPING = "Piping";
        private readonly ApplicationDbContext _dbContext;

        public Piping5DDataService(ApplicationDbContext dbContext)
        {
            _dbContext = dbContext;
        }

        #region Implemented Methods
        public async Task RefreshCompletenessDataAsync(string config)
        {
            using var transaction = await _dbContext.Database.BeginTransactionAsync();

            try
            {
                await DeleteAllPiping5DDataAsync(config);
                await DeleteAllPiping5DTagRelDataAsync(config);
                await DeleteAllPiping5DChartDataAsync(config);

                await InsertPiping5DDataAsync(config);

                await transaction.CommitAsync();
            }
            catch (Exception exception)
            {
                await transaction.RollbackAsync();
                throw;
            }
        }

        public async Task<List<FGIP_5D_PIPING>> Get5DPipingData(string config)
        {
            return await _dbContext.FGIP_5D_PIPING.Where(x => x.CONFIG == config).OrderBy(x => x.ARM5DObjPipingCategories).ToListAsync();
        }

        public async Task<List<FGIP_5D_PIPING>> Get5DPipingDataByConfigAndCategory(string config, string category)
        {
            return await _dbContext.FGIP_5D_PIPING
                                   .Where(x => x.CONFIG == config && x.ARM5DObjPipingCategories == category)
                                   .OrderBy(x => x.ARM5DObjPipingCategories)
                                   .ToListAsync();
        }

        public async Task<List<FGIP_5D_CHART>> Get5DPipingChartDataByConfigAndDiscipline(string config, string discipline)
        {
            return await _dbContext.FGIP_5D_CHART
                           .Where(x => x.CONFIG == config && x.DISCIPLINE == discipline)
                           .Select(x => new FGIP_5D_CHART
                           {
                               OBID = x.OBID,
                               CONFIG = x.CONFIG,
                               DISCIPLINE = x.DISCIPLINE,
                               CATEGORY = x.CATEGORY,
                               VALUE = float.Parse(x.VALUE.ToString()),
                               TEXT = x.TEXT
                           })
                           .OrderBy(x => x.CATEGORY)
                           .ToListAsync();
        }

        #endregion

        #region Private Methods
        public async Task DeleteAllPiping5DDataAsync(string config)
        {
            await _dbContext.Database.ExecuteSqlRawAsync(string.Format("DELETE FROM FGIP_5D_PIPING WHERE CONFIG = '{0}'", config));
        }

        public async Task DeleteAllPiping5DTagRelDataAsync(string config)
        {
            await _dbContext.Database.ExecuteSqlRawAsync(string.Format("DELETE FROM FGIP_5D_TAG WHERE CONFIG = '{0}' AND ARM5DDISCIPLINE = '{1}'", config, DISCIPLINE_PIPING));
        }

        public async Task DeleteAllPiping5DChartDataAsync(string config)
        {
            await _dbContext.Database.ExecuteSqlRawAsync(string.Format("DELETE FROM FGIP_5D_CHART WHERE CONFIG = '{0}' AND DISCIPLINE = '{1}'", config, DISCIPLINE_PIPING));
        }

        public async Task InsertPiping5DDataAsync(string config)
        {
            // All 5D Piping 리스트
            string strQueryAll5DPiping = string.Format(
                @"
                SELECT 
                    PP5D.OBID AS [OBID],
                    PP5D.OBJUID AS [OBJUID],
                    PP5D.CONFIG AS [CONFIG],
                    MAX(CASE WHEN PP5DPR.PROPERTYDEFUID = 'ARM5DObjPipingDiscipline' THEN PP5DPR.STRVALUE END) AS [ARM5DOBJPIPINGDISCIPLINE],
                    MAX(CASE WHEN PP5DPR.PROPERTYDEFUID = 'ARM5DObjPipingCategories' THEN PP5DPR.STRVALUE END) AS [ARM5DOBJPIPINGCATEGORIES],
	                MAX(CASE WHEN PP5DPR.PROPERTYDEFUID = 'ARM5DObjPipingCWPCode' THEN PP5DPR.STRVALUE END) AS [ARM5DOBJPIPINGCWPCODE],
                    MAX(CASE WHEN PP5DPR.PROPERTYDEFUID = 'ARM5DObjPipingBookNo' THEN PP5DPR.STRVALUE END) AS [ARM5DOBJPIPINGBOOKNO],
                    MAX(CASE WHEN PP5DPR.PROPERTYDEFUID = 'ARM5DObjPipingISONo' THEN PP5DPR.STRVALUE END) AS [ARM5DOBJPIPINGISONO],
                    MAX(CASE WHEN PP5DPR.PROPERTYDEFUID = 'ARM5DObjPipeline' THEN PP5DPR.STRVALUE END) AS [ARM5DOBJPIPELINE],
                    MAX(CASE WHEN PP5DPR.PROPERTYDEFUID = 'ARM5DObjPipingPipeRun' THEN PP5DPR.STRVALUE END) AS [ARM5DOBJPIPINGPIPERUN],
                    MAX(CASE WHEN PP5DPR.PROPERTYDEFUID = 'ARM5DObjPipingName' THEN PP5DPR.STRVALUE END) AS [ARM5DOBJPIPINGNAME],
	                MAX(CASE WHEN PP5DPR.PROPERTYDEFUID = 'ARM5DObjPipingLength' THEN PP5DPR.STRVALUE END) AS [ARM5DOBJPIPINGLENGTH],
                    MAX(CASE WHEN PP5DPR.PROPERTYDEFUID = 'ARM5DObjPipingDryWeight' THEN PP5DPR.STRVALUE END) AS [ARM5DOBJPIPINGDRYWEIGHT],
                    MAX(CASE WHEN PP5DPR.PROPERTYDEFUID = 'ARM5DObjPipingNPD' THEN PP5DPR.STRVALUE END) AS [ARM5DOBJPIPINGNPD],
	                MAX(CASE WHEN PP5DPR.PROPERTYDEFUID = 'ARM5DObjPipingSpool' THEN PP5DPR.STRVALUE END) AS [ARM5DOBJPIPINGSPOOL],
	                MAX(CASE WHEN PP5DPR.PROPERTYDEFUID = 'ARM5DObjPipingWeldNo' THEN PP5DPR.STRVALUE END) AS [ARM5DOBJPIPINGWELDNO],
                    MAX(CASE WHEN PP5DPR.PROPERTYDEFUID = 'ARM5DObjPipingSupportAssembly' THEN PP5DPR.STRVALUE END) AS [ARM5DOBJPIPINGSUPPORTASSEMBLY],
	                MAX(CASE WHEN PP5DPR.PROPERTYDEFUID = 'ARM5DObjPipingMaterialUnitCost' THEN PP5DPR.STRVALUE END) AS [ARM5DOBJPIPINGMATERIALUNITCOST],
                    MAX(CASE WHEN PP5DPR.PROPERTYDEFUID = 'ARM5DObjPipingFabUnitCost' THEN PP5DPR.STRVALUE END) AS [ARM5DOBJPIPINGFABUNITCOST],
                    MAX(CASE WHEN PP5DPR.PROPERTYDEFUID = 'ARM5DObjPipingInstallationUnitCost' THEN PP5DPR.STRVALUE END) AS [ARM5DOBJPIPINGINSTALLATIONUNITCOST],
                    MAX(CASE WHEN PP5DPR.PROPERTYDEFUID = 'ARM5DObjPipingMaterialCost' THEN PP5DPR.STRVALUE END) AS [ARM5DOBJPIPINGMATERIALCOST],
                    MAX(CASE WHEN PP5DPR.PROPERTYDEFUID = 'ARM5DObjPipingFabCost' THEN PP5DPR.STRVALUE END) AS [ARM5DOBJPIPINGFABCOST],
	                MAX(CASE WHEN PP5DPR.PROPERTYDEFUID = 'ARM5DObjPipingInstallationCost' THEN PP5DPR.STRVALUE END) AS [ARM5DOBJPIPINGINSTALLATIONCOST],
                    MAX(CASE WHEN PP5DPR.PROPERTYDEFUID = 'ARM5DObjPipingTotalCost' THEN PP5DPR.STRVALUE END) AS [ARM5DOBJPIPINGTOTALCOST],
                    MAX(CASE WHEN PP5DPR.PROPERTYDEFUID = 'ARM5DObjPipingRatio' THEN PP5DPR.STRVALUE END) AS [ARM5DOBJPIPINGRATIO]
                FROM 
                    DATAOBJ AS PP5D
                INNER JOIN 
                    DATAOBJPR AS PP5DPR ON PP5DPR.OBJOBID = PP5D.OBID
                    AND PP5D.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                WHERE 
                    PP5D.CONFIG = '{0}'
                    AND PP5D.OBJDEFUID = 'ARM5DObjectPiping'
                    AND PP5D.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                GROUP BY 
                    PP5D.OBID, PP5D.OBJUID, PP5D.CONFIG
                ", config
            );

            var all5DPipingList = await _dbContext
                .FGIP_5D_PIPING
                .FromSqlRaw(strQueryAll5DPiping).AsNoTracking().ToListAsync();

            if (all5DPipingList.Any())
            {
                // FGIP_5D_PIPING
                _dbContext.FGIP_5D_PIPING.AddRange(all5DPipingList);
                _dbContext.SaveChanges();

                //ChartData
                //1. Get Total Cost
                var totalCostSum = all5DPipingList.Sum(pipingData => _5DUtil.ConvertStringToNumber(pipingData.ARM5DObjPipingTotalCost));

                //2. Get Distinct Categories
                var distinctCategories = all5DPipingList
                                        .Select(pipingData => pipingData.ARM5DObjPipingCategories)
                                        .Distinct()
                                        .ToList();

                var chartDataList = new List<FGIP_5D_CHART>();
                foreach (var categories in distinctCategories)
                {
                    var totalCostSumForCategory = all5DPipingList
                                                    .Where(pipingData => pipingData.ARM5DObjPipingCategories == categories)
                                                    .Sum(pipingData => _5DUtil.ConvertStringToNumber(pipingData.ARM5DObjPipingTotalCost));
                    var percentage = totalCostSumForCategory / totalCostSum;

                    FGIP_5D_CHART chartItem = new FGIP_5D_CHART
                    {
                        OBID = Guid.NewGuid().ToString(),
                        CONFIG = config,
                        DISCIPLINE = DISCIPLINE_PIPING,
                        CATEGORY = categories,
                        VALUE = (float)percentage,
                        TEXT = totalCostSumForCategory.ToString()
                    };
                    chartDataList.Add(chartItem);
                }

                // FGIP_5D_CHART
                _dbContext.FGIP_5D_CHART.AddRange(chartDataList);
                _dbContext.SaveChanges();
            }

            // 5D Piping - Tag rel 리스트
            string strQueryAll5DPipingTagRel = string.Format(
                @"
                    SELECT 
                        ALLTAG.OBID,
                        ALLTAG.OBJUID,
                        ALLTAG.CONFIG,
                        ALLTAG.NAME,
	                    ALLTAG.DESCRIPTION,
	                    ALLTAG.SDAITEMCLASSIFICATION,
	                    ALLTAG.ARMTAGDISCIPLINE,
	                    ALLTAG.ARMSENADISCIPLINE,
	                    ALLTAG.CREATIONDATE,
	                    ALLTAG.LASTUPDATEDATE,
                        PIPING.ARM5DOBJPIPINGDISCIPLINE AS ARM5DDISCIPLINE,
                        PIPING.ARM5DOBJPIPINGCATEGORIES AS ARM5DCATEGORIES
                    FROM 
                        (SELECT TAGOBJ.OBID AS OBID
			                    , TAGOBJ.OBJUID AS OBJUID    
			                    , TAGOBJ.CONFIG AS CONFIG
			                    , MAX(TAGOBJ.OBJNAME) AS NAME
			                    , MAX(TAGOBJ.DESCRIPTION) AS DESCRIPTION
			                    , MAX(CASE WHEN TAGPROPERTY.PROPERTYDEFUID = 'ARMTagClassName' THEN CASE WHEN PROPERTYENUM.OBJNAME IS NOT NULL THEN PROPERTYENUM.OBJNAME ELSE TAGPROPERTY.STRVALUE END END) AS [SDAITEMCLASSIFICATION]
			                    , MAX(TAGDISCIPLINEOBJ.OBJNAME) AS [ARMTAGDISCIPLINE]
			                    , MAX(CASE WHEN TAGPROPERTY.PROPERTYDEFUID = 'ARMSENADiscipline' THEN CASE WHEN PROPERTYENUM.OBJNAME IS NOT NULL THEN PROPERTYENUM.OBJNAME ELSE TAGPROPERTY.STRVALUE END END) AS [ARMSENADISCIPLINE]
			                    , MAX(TAGOBJ.CREATIONDATE) AS CREATIONDATE
			                    , MAX(TAGOBJ.LASTUPDATED) AS LASTUPDATEDATE
   			                    FROM DATAOBJ AS TAGOBJ      		
					                    LEFT OUTER JOIN DATAOBJPR AS TAGDISCIPLINE
      					                    ON TAGOBJ.OBID = TAGDISCIPLINE.OBJOBID
      					                    AND TAGDISCIPLINE.PROPERTYDEFUID = 'ARMSENADiscipline'
      					                    AND TAGDISCIPLINE.TERMINATIONDATE = '9999/12/31-23:59:59:999'
					                    LEFT OUTER JOIN SCHEMAOBJ AS TAGDISCIPLINEOBJ
      					                    ON TAGDISCIPLINE.STRVALUE = TAGDISCIPLINEOBJ.OBJUID
      					                    AND TAGDISCIPLINEOBJ.OBJDEFUID = 'EnumEnum'
      					                    AND TAGDISCIPLINEOBJ.TERMINATIONDATE = '9999/12/31-23:59:59:999'
					                    LEFT OUTER JOIN DATAOBJPR AS TAGPROPERTY
      					                    ON TAGOBJ.OBID = TAGPROPERTY.OBJOBID
      					                    AND TAGPROPERTY.TERMINATIONDATE = '9999/12/31-23:59:59:999'
					                    LEFT OUTER JOIN SCHEMAOBJ AS PROPERTYUOM
         					                    ON TAGPROPERTY.UOM = PROPERTYUOM.OBJUID
         					                    AND PROPERTYUOM.OBJDEFUID ='UoMEnum'
         					                    AND PROPERTYUOM.TERMINATIONDATE = '9999/12/31-23:59:59:999'
					                    LEFT OUTER JOIN SCHEMAOBJ AS PROPERTYENUM
         					                    ON TAGPROPERTY.STRVALUE = PROPERTYENUM.OBJUID
         					                    AND PROPERTYENUM.OBJDEFUID ='EnumEnum'
         					                    AND PROPERTYENUM.TERMINATIONDATE = '9999/12/31-23:59:59:999'
   			                    WHERE TAGOBJ.OBJDEFUID = 'FDWTAG'
			                      --and TAGOBJ.OBID = '6FKN000A'
		                    GROUP BY TAGOBJ.OBID, TAGOBJ.OBJUID, TAGOBJ.CONFIG) AS ALLTAG
                    INNER JOIN FGIP_5D_PIPING AS PIPING
                    ON 
	                    ALLTAG.CONFIG = '{0}'
	                    AND PIPING.CONFIG = '{0}'
                        AND ALLTAG.NAME = PIPING.ARM5DOBJPIPINGNAME
                 ", config
            );

            var all5DPipingTagRelList = await _dbContext
                .FGIP_5D_TAG
                .FromSqlRaw(strQueryAll5DPipingTagRel).AsNoTracking().ToListAsync();

            if (all5DPipingTagRelList.Any())
            {
                var grouped5DPipingTagRelData = all5DPipingTagRelList
                    .GroupBy(r => new { r.OBID })
                    .Select(g => new FGIP_5D_TAG
                    {
                        OBID = g.Key.OBID,
                        OBJUID = g.Max(x => x.OBJUID),
                        CONFIG = g.Max(x => x.CONFIG),
                        Name = g.Max(x => x.Name),
                        Description = g.Max(x => x.Description),
                        SDAItemClassification = g.Max(x => x.SDAItemClassification),
                        ARMTagDiscipline = g.Max(x => x.ARMTagDiscipline),
                        ARMSENADiscipline = g.Max(x => x.ARMSENADiscipline),
                        CreationDate = g.Max(x => x.CreationDate),
                        LastUpdateDate = g.Max(x => x.LastUpdateDate),
                        ARM5DDISCIPLINE = g.Max(x => x.ARM5DDISCIPLINE),
                        ARM5DCATEGORIES = g.Max(x => x.ARM5DCATEGORIES)
                    })
                .ToList();

                _dbContext.FGIP_5D_TAG.AddRange(grouped5DPipingTagRelData);
                _dbContext.SaveChanges();
            }
        }
        #endregion
    }
}

